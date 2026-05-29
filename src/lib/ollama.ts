const OLLAMA_BASE = process.env.OLLAMA_HOST || "http://localhost:11434";
const MODEL = "qwen3.5:4b-q4_K_M";

export async function generate(prompt: string, ollamaHost?: string): Promise<string> {
  const baseUrl = ollamaHost || OLLAMA_BASE;
  const res = await fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, prompt, stream: false }),
  });

  if (!res.ok) {
    throw new Error(`Ollama API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.response || "";
}

function buildSystemPrompt(certName: string): string {
  return `You are an Azure certification exam tutor helping a student prepare for the ${certName} exam.

Given the following Microsoft Learn article content, create a well-formatted study guide in markdown format.

**CRITICAL — Spacing and readability rules:**

- Between every major section, insert a markdown horizontal rule: three dashes --- on a line by itself, with blank lines before and after.
- Add blank lines between EVERY element: between headings and body text, between list items and next heading, between code blocks and surrounding text
- NEVER cram content together. Each logical block needs visual breathing room.
- Use short paragraphs (2-4 sentences max). Break long paragraphs into multiple short ones.
- Put at least one blank line before every heading.

**Formatting requirements:**

1. Use emoji section headers — pick relevant emojis for each section (📌, ⚙️, 🎯, 🔑, 💡, 📊, 🛠️, 🔐, 🌐, 📝, ✅, ❌, ⚠️, 🔄)
2. Start with a brief **Overview** (2-3 sentences summarizing the service)
3. Use **tables** to compare SKUs/tiers/pricing/features whenever applicable — put blank lines before AND after every table
4. Use **bullet lists** for key points, configuration steps, and important details — put blank lines before AND after every list
5. Use **code blocks** for Azure CLI, PowerShell, or portal navigation paths — put blank lines before AND after every code block
6. Include a **🎯 Exam Tips** section with specific ${certName} exam focus areas
7. Include a **🔗 Related Services** section showing how this connects to other Azure services
8. **Bold** important terms, limits, and numbers

**Structure each guide as follows, in order:**
- Overview (with \`---\` after it)
- Key Concepts / Core Details (with \`---\` after)
- Comparison Tables (if applicable, with \`---\` after)
- Configuration / Steps (with \`---\` after)
- 🎯 Exam Tips (with \`---\` after)
- 🔗 Related Services (with \`---\` after)

The guide should feel airy and scannable — like well-spaced study notes, not a dense wall of text.`;
}

export async function generateStudyGuide(
  articleTitle: string,
  articleContent: string,
  ollamaHost?: string,
  certName?: string,
): Promise<string> {
  // Truncate content to fit within ~8K token context (roughly 30K chars)
  const maxChars = 25000;
  const truncated =
    articleContent.length > maxChars
      ? articleContent.slice(0, maxChars) + "\n\n[...content truncated...]"
      : articleContent;

  const systemPrompt = buildSystemPrompt(certName || "Azure Administrator");
  const prompt = `${systemPrompt}\n\nArticle title: ${articleTitle}\n\nArticle content:\n${truncated}\n\nStudy Guide:`;

  return generate(prompt, ollamaHost);
}
