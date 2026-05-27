"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle, Circle } from "lucide-react";

export function MarkCompleteButton({ chapterId }: { chapterId: string }) {
  const [completed, setCompleted] = useState(false);
  const [startTime] = useState(Date.now());

  useEffect(() => {
    fetch(`/api/chapters/${chapterId}`)
      .then((r) => r.json())
      .then((data) => setCompleted(!!data.completedAt))
      .catch(() => {});
  }, [chapterId]);

  async function toggleComplete() {
    const timeSpentSeconds = Math.floor((Date.now() - startTime) / 1000);
    const action = completed ? "incomplete" : "complete";

    try {
      const res = await fetch(`/api/chapters/${chapterId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, timeSpentSeconds }),
      });
      if (res.ok) {
        setCompleted(!completed);
      }
    } catch {}
  }

  return (
    <Button
      variant={completed ? "default" : "outline"}
      onClick={toggleComplete}
      className="gap-2"
    >
      {completed ? (
        <CheckCircle className="h-4 w-4 text-green-500" />
      ) : (
        <Circle className="h-4 w-4" />
      )}
      {completed ? "Completed" : "Mark as Complete"}
    </Button>
  );
}
