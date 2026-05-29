import { NextRequest, NextResponse } from "next/server";
import { getRawDb, saveDbToFile } from "@/db/drizzle";
import crypto from "crypto";
import { getArticles } from "@/lib/cert-data";
import { generate } from "@/lib/ollama";

const QUESTION_TYPES = ["multiple_choice", "true_false", "scenario"] as const;
const DIFFICULTIES = ["easy", "medium", "hard"] as const;

function buildPrompt(
  count: number,
  domainName: string,
  domainDescription: string,
  articleTitles: string[],
  difficulty: string,
  certName: string,
): string {
  const articleContext = articleTitles.map((t) => `- ${t}`).join("\n");

  return `You are an Azure certification exam question writer for the ${certName} exam.

Generate exactly ${count} exam-style practice questions for the domain "${domainName}".

Domain description: ${domainDescription}

Relevant topics covered by this domain:
${articleContext}

Difficulty level: ${difficulty}

Requirements for each question:
- Vary the question types between multiple_choice (4 options), true_false (2 options), and scenario-based (4 options)
- Make questions realistic and exam-style, similar to actual ${certName} questions
- Each question must have a clear correct answer and a detailed explanation
- The explanation should be 2-4 sentences and explain WHY the answer is correct and why others are wrong
- Include specific Azure service names, SKUs, limits, and configuration details
- Do NOT repeat existing obvious questions (e.g., "Which cmdlet creates a VM?")

Respond with ONLY a valid JSON array (no markdown, no code fences). Each object in the array must have this exact structure:
{
  "type": "multiple_choice" | "true_false" | "scenario",
  "questionText": "The full question text",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswerIndex": 0,
  "explanation": "Detailed explanation of the correct answer",
  "difficulty": "${difficulty}",
  "sourceReference": "azure-docs/related-service"
}`;
}

interface GeneratedQuestion {
  type: "multiple_choice" | "true_false" | "scenario";
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
  sourceReference?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { count = 5, domainId, difficulty = "medium", ollamaHost, certId = "az-104", certName = "Azure Administrator AZ-104" } = body as {
      count?: number;
      domainId?: string;
      difficulty?: string;
      ollamaHost?: string;
      certId?: string;
      certName?: string;
    };

    if (count < 1 || count > 20) {
      return NextResponse.json({ error: "Count must be between 1 and 20" }, { status: 400 });
    }

    if (!DIFFICULTIES.includes(difficulty as typeof DIFFICULTIES[number])) {
      return NextResponse.json({ error: "Difficulty must be easy, medium, or hard" }, { status: 400 });
    }

    const rawDb = await getRawDb();

    // Get domain info
    let domainName = "Azure";
    let domainDescription = "Azure administration";
    let articleTitles: string[] = [];

    if (domainId) {
      try {
        const stmt = rawDb.prepare("SELECT name, description FROM exam_domains WHERE id = ?");
        stmt.bind([domainId]);
        if (stmt.step()) {
          const row = stmt.getAsObject() as { name: string; description: string };
          domainName = row.name;
          domainDescription = row.description;
        }
        stmt.free();
      } catch {}

      // Get article titles for this domain
      const articles = getArticles(certId);
      const domainArticles = articles.filter((a) => a.domainId === domainId);
      articleTitles = domainArticles.map((a) => a.title);
    } else {
      articleTitles = getArticles(certId).map((a) => a.title);
    }

    const prompt = buildPrompt(count, domainName, domainDescription, articleTitles, difficulty, certName);

    const response = await generate(prompt, ollamaHost);

    // Parse the JSON response
    let generatedQuestions: GeneratedQuestion[];
    try {
      // Clean response — remove markdown code fences if present
      let cleaned = response.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
      }
      generatedQuestions = JSON.parse(cleaned);

      // Ensure it's an array
      if (!Array.isArray(generatedQuestions)) {
        generatedQuestions = [generatedQuestions];
      }
    } catch {
      return NextResponse.json(
        { error: "Failed to parse generated questions. Ollama returned invalid JSON." },
        { status: 422 }
      );
    }

    // Validate and save each question
    const saved: Array<{ id: string; type: string; questionText: string }> = [];
    const errors: string[] = [];

    for (let i = 0; i < generatedQuestions.length; i++) {
      const q = generatedQuestions[i];

      // Validate required fields
      if (!q.questionText || !q.options || !Array.isArray(q.options) || q.options.length < 2) {
        errors.push(`Question ${i + 1}: missing or invalid options`);
        continue;
      }
      if (typeof q.correctAnswerIndex !== "number" || q.correctAnswerIndex < 0 || q.correctAnswerIndex >= q.options.length) {
        errors.push(`Question ${i + 1}: invalid correctAnswerIndex`);
        continue;
      }
      if (!q.explanation) {
        errors.push(`Question ${i + 1}: missing explanation`);
        continue;
      }

      const questionType = q.type && QUESTION_TYPES.includes(q.type) ? q.type : "multiple_choice";
      const questionDifficulty = q.difficulty && DIFFICULTIES.includes(q.difficulty) ? q.difficulty : difficulty;

      const id = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);

      rawDb.run(
        `INSERT INTO questions (id, domain_id, type, question_text, options, correct_answer_index, explanation, difficulty, source_reference, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          domainId || null,
          questionType,
          q.questionText,
          JSON.stringify(q.options),
          q.correctAnswerIndex,
          q.explanation,
          questionDifficulty,
          q.sourceReference || "ai-generated",
          now,
        ]
      );

      saved.push({ id, type: questionType, questionText: q.questionText });
    }

    await saveDbToFile();

    const totalRequested = Math.min(count, generatedQuestions.length);

    return NextResponse.json({
      success: true,
      message: `Generated ${saved.length} of ${totalRequested} questions`,
      saved: saved.length,
      total: totalRequested,
      errors: errors.length > 0 ? errors : undefined,
      questions: saved,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (message.includes("fetch") || message.includes("ECONNREFUSED")) {
      return NextResponse.json(
        { error: "Cannot reach Ollama. Make sure it's running and OLLAMA_HOST is configured correctly." },
        { status: 503 }
      );
    }

    console.error("Error generating questions:", error);
    return NextResponse.json({ error: `Failed to generate questions: ${message}` }, { status: 500 });
  }
}
