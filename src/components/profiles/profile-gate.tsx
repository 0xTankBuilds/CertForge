"use client";

import { type ReactNode } from "react";
import { useProfile } from "@/components/profiles/profile-provider";
import { ProfilePicker } from "@/components/profiles/profile-picker";

export function ProfileGate({ children }: { children: ReactNode }) {
  const { profile, loading, showPicker } = useProfile();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!profile || showPicker) {
    return <ProfilePicker />;
  }

  return <>{children}</>;
}
