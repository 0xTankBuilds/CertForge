"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, CheckCircle, AlertCircle } from "lucide-react";

interface GenerateGuideButtonProps {
  articleId: string;
  articleTitle: string;
}

export function GenerateGuideButton({ articleId, articleTitle }: GenerateGuideButtonProps) {
  const [status, setStatus] = useState<"idle" | "generating" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleGenerate() {
    setStatus("generating");
    setMessage("");

    try {
      const res = await fetch("/api/study-guides/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId }),
      });

      const data = await res.json();

      if (res.ok) {
        setStatus("success");
        setMessage("Study guide generated! Reload the page to view it.");
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setStatus("error");
        setMessage(data.error || "Failed to generate study guide");
      }
    } catch {
      setStatus("error");
      setMessage("Failed to connect to the server");
    }
  }

  if (status === "success") {
    return (
      <div className="flex items-center gap-2 text-sm text-green-600">
        <CheckCircle className="h-4 w-4" />
        Study guide generated! Reloading...
      </div>
    );
  }

  return (
    <div>
      <Button
        variant="outline"
        size="sm"
        onClick={handleGenerate}
        disabled={status === "generating"}
      >
        {status === "generating" ? (
          <>
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            Generating...
          </>
        ) : (
          <>
            <Sparkles className="mr-1 h-4 w-4" />
            Generate AI Study Guide
          </>
        )}
      </Button>
      {status === "error" && (
        <div className="flex items-center gap-1 text-sm text-red-500 mt-2">
          <AlertCircle className="h-4 w-4" />
          {message}
        </div>
      )}
    </div>
  );
}
