"use client";

import { useState, useCallback, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckCircle, XCircle, ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useProfile } from "@/components/profiles/profile-provider";

interface Question {
  id: string;
  type: string;
  questionText: string;
  options: string[];
  difficulty: string;
  domainId: string | null;
}

interface AnswerResult {
  isCorrect: boolean;
  correctAnswerIndex: number;
  explanation: string;
}

function QuizSessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get("type") || "comprehensive";
  const domainId = searchParams.get("domainId");
  const { profile } = useProfile();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [answers, setAnswers] = useState<{ questionId: string; isCorrect: boolean }[]>([]);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const startQuiz = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, domainId, profileId: profile?.id }),
      });
      if (!res.ok) throw new Error("Failed to start quiz");
      const data = await res.json();
      setSessionId(data.sessionId);
      setQuestions(data.questions);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start quiz");
    } finally {
      setLoading(false);
    }
  }, [type, domainId, profile?.id]);

  useEffect(() => {
    startQuiz();
  }, [startQuiz]);

  async function submitAnswer() {
    if (selectedAnswer === null || !sessionId) return;
    setSubmitted(true);

    try {
      const res = await fetch("/api/quiz", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          questionId: questions[currentIndex].id,
          selectedAnswerIndex: selectedAnswer,
        }),
      });
      if (!res.ok) throw new Error("Failed to submit answer");
      const data = await res.json();
      setResult(data);
      setAnswers((prev) => [...prev, { questionId: questions[currentIndex].id, isCorrect: data.isCorrect }]);
    } catch {
      setSubmitted(false);
    }
  }

  function nextQuestion() {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedAnswer(null);
      setResult(null);
      setSubmitted(false);
    } else {
      const correctCount = answers.filter((a) => a.isCorrect).length + (result?.isCorrect ? 1 : 0);
      setScore(Math.round((correctCount / questions.length) * 100));
      setFinished(true);
    }
  }

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="p-8 text-center">
            <div className="animate-pulse space-y-4">
              <div className="h-6 w-48 bg-muted rounded mx-auto" />
              <div className="h-4 w-64 bg-muted rounded mx-auto" />
            </div>
            <p className="text-muted-foreground mt-4">Loading questions...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={startQuiz}>Retry</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (finished) {
    const correctCount = answers.filter((a) => a.isCorrect).length;
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Quiz Complete!</CardTitle>
            <CardDescription>
              You scored {score}% ({correctCount}/{questions.length} correct)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-center gap-8 py-4">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{correctCount}</div>
                <div className="text-sm text-muted-foreground">Correct</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-600">{questions.length - correctCount}</div>
                <div className="text-sm text-muted-foreground">Incorrect</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-2">
              <Button onClick={() => router.push("/quiz")}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Quiz
              </Button>
              <Button variant="outline" onClick={startQuiz}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const question = questions[currentIndex];
  if (!question) return null;

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-4 md:space-y-6">
      {/* Progress bar */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>Question {currentIndex + 1} of {questions.length}</span>
        <span>{Math.round(((currentIndex + (submitted ? 1 : 0)) / questions.length) * 100)}%</span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div
          className="h-2 rounded-full bg-primary transition-all"
          style={{ width: `${((currentIndex + (submitted ? 1 : 0)) / questions.length) * 100}%` }}
        />
      </div>

      {/* Question card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-medium text-muted-foreground uppercase">
              {question.type.replace("_", " ")}
            </span>
            <span className="text-xs text-muted-foreground">•</span>
            <span className="text-xs text-muted-foreground capitalize">{question.difficulty}</span>
          </div>
          <CardTitle className="text-lg">{question.questionText}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {question.options.map((option, idx) => {
            let variant: "default" | "outline" | "secondary" | "ghost" = "outline";
            if (submitted) {
              if (idx === result?.correctAnswerIndex) variant = "default";
              else if (idx === selectedAnswer && !result?.isCorrect) variant = "secondary";
            } else if (idx === selectedAnswer) {
              variant = "default";
            }

            return (
              <Button
                key={idx}
                variant={variant}
                className="w-full justify-start text-left h-auto py-3 px-4 text-sm"
                disabled={submitted}
                onClick={() => setSelectedAnswer(idx)}
              >
                <span className="mr-3 font-mono text-sm shrink-0">{String.fromCharCode(65 + idx)}.</span>
                <span className="flex-1 break-words">{option}</span>
                {submitted && idx === result?.correctAnswerIndex && (
                  <CheckCircle className="h-4 w-4 text-green-500 shrink-0 ml-2" />
                )}
                {submitted && idx === selectedAnswer && !result?.isCorrect && (
                  <XCircle className="h-4 w-4 text-red-500 shrink-0 ml-2" />
                )}
              </Button>
            );
          })}
        </CardContent>
      </Card>

      {/* Explanation and navigation */}
      {submitted && result && (
        <Card className={result.isCorrect ? "border-green-200 dark:border-green-800" : "border-red-200 dark:border-red-800"}>
          <CardContent className="p-4">
            <p className="text-sm font-medium mb-1">
              {result.isCorrect ? "✓ Correct!" : "✗ Incorrect"}
            </p>
            <p className="text-sm text-muted-foreground">{result.explanation}</p>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-between gap-2">
        <Button
          variant="ghost"
          disabled={currentIndex === 0}
          onClick={() => {
            setCurrentIndex((i) => i - 1);
            setSelectedAnswer(null);
            setResult(null);
            setSubmitted(false);
          }}
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Previous
        </Button>

        {!submitted ? (
          <Button onClick={submitAnswer} disabled={selectedAnswer === null}>
            Submit Answer
          </Button>
        ) : (
          <Button onClick={nextQuestion}>
            {currentIndex < questions.length - 1 ? (
              <>Next <ArrowRight className="ml-2 h-4 w-4" /></>
            ) : (
              "View Results"
            )}
          </Button>
        )}
      </div>
    </div>
  );
}

export default function QuizSessionPage() {
  return (
    <Suspense fallback={
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="p-8 text-center">
            <div className="animate-pulse space-y-4">
              <div className="h-6 w-48 bg-muted rounded mx-auto" />
              <div className="h-4 w-64 bg-muted rounded mx-auto" />
            </div>
            <p className="text-muted-foreground mt-4">Loading...</p>
          </CardContent>
        </Card>
      </div>
    }>
      <QuizSessionContent />
    </Suspense>
  );
}
