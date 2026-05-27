"use client";

import { useState, useRef, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { ShieldAlert, X, ArrowLeft } from "lucide-react";

interface PinDialogProps {
  profileName: string;
  onVerify: (pin: string) => Promise<boolean>;
  onCancel: () => void;
  onBack?: () => void;
}

export function PinDialog({ profileName, onVerify, onCancel, onBack }: PinDialogProps) {
  const [digits, setDigits] = useState<string[]>(["", "", "", ""]);
  const [error, setError] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([null, null, null, null]);

  function handleDigitChange(index: number, value: string) {
    if (value && !/^\d$/.test(value)) return;

    const newDigits = [...digits];
    newDigits[index] = value;
    setDigits(newDigits);
    setError(false);

    // Auto-advance to next field
    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 4 digits entered
    if (value && index === 3) {
      const pin = [...newDigits.slice(0, 3), value].join("");
      submitPin(pin);
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function submitPin(pin: string) {
    setVerifying(true);
    setError(false);
    const valid = await onVerify(pin);
    if (!valid) {
      setError(true);
      setDigits(["", "", "", ""]);
      inputRefs.current[0]?.focus();
    }
    setVerifying(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card rounded-xl shadow-2xl p-6 w-full max-w-sm mx-4 border">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {onBack && (
              <button onClick={onBack} className="p-1 hover:bg-muted rounded-md">
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <ShieldAlert className="h-5 w-5 text-amber-500" />
          </div>
          <button onClick={onCancel} className="p-1 hover:bg-muted rounded-md">
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="text-lg font-semibold text-center">Enter PIN</h3>
        <p className="text-sm text-muted-foreground text-center mt-1 mb-6">
          {profileName} is PIN-protected
        </p>

        {/* Digit inputs */}
        <div className="flex justify-center gap-3 mb-4">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { inputRefs.current[i] = el; }}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={(e) => handleDigitChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className={`w-12 h-14 text-center text-xl font-bold rounded-lg border-2 bg-background
                ${error ? "border-red-500" : "border-input"}
                focus:border-primary focus:outline-none`}
              autoFocus={i === 0}
              disabled={verifying}
            />
          ))}
        </div>

        {error && (
          <p className="text-sm text-red-500 text-center mb-2">Incorrect PIN. Try again.</p>
        )}

        <div className="flex justify-center mt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDigits(["", "", "", ""]);
              inputRefs.current[0]?.focus();
            }}
          >
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
