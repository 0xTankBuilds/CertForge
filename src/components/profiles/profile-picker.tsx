"use client";

import { useState } from "react";
import { useProfile } from "@/components/profiles/profile-provider";
import { PinDialog } from "@/components/profiles/pin-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Shield, Plus, GraduationCap, Trash2, Check, X } from "lucide-react";

const colorMap: Record<string, string> = {
  blue: "bg-blue-500",
  green: "bg-green-500",
  purple: "bg-purple-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  teal: "bg-teal-500",
  indigo: "bg-indigo-500",
  orange: "bg-orange-500",
};

function ProfileAvatar({ name, color, size = "md" }: { name: string; color: string; size?: "sm" | "md" | "lg" }) {
  const sizeClasses = size === "lg" ? "h-16 w-16 text-xl" : size === "sm" ? "h-8 w-8 text-xs" : "h-12 w-12 text-sm";
  const bgClass = colorMap[color] || "bg-blue-500";
  return (
    <div className={`${sizeClasses} ${bgClass} rounded-full flex items-center justify-center text-white font-bold`}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

export function ProfilePicker() {
  const { profiles, selectProfile, createProfile, deleteProfile, refreshProfiles } = useProfile();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPin, setNewPin] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [pinProfile, setPinProfile] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError("");

    if (!newName.trim()) {
      setCreateError("Name is required");
      return;
    }
    if (newName.trim().length > 20) {
      setCreateError("Name must be 20 characters or less");
      return;
    }
    if (newPin && !/^\d{4}$/.test(newPin)) {
      setCreateError("PIN must be exactly 4 digits");
      return;
    }

    setCreating(true);
    const profile = await createProfile(newName.trim(), newPin || undefined);
    setCreating(false);

    if (profile) {
      setShowCreate(false);
      setNewName("");
      setNewPin("");
    } else {
      setCreateError("Failed to create profile");
    }
  }

  async function handleProfileClick(id: string) {
    const success = await selectProfile(id);
    if (!success) {
      // PIN required — show PIN dialog
      const target = profiles.find((p) => p.id === id);
      if (target?.hasPin) {
        setPinProfile({ id, name: target.name });
      }
    }
  }

  async function handlePinVerify(pin: string): Promise<boolean> {
    if (!pinProfile) return false;
    return selectProfile(pinProfile.id, pin);
  }

  async function handleDelete(id: string) {
    await deleteProfile(id);
    setDeleting(null);
  }

  // Full-page picker
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/50 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary mb-4">
            <GraduationCap className="h-7 w-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">AZ-104 Study</h1>
          <p className="text-muted-foreground mt-1">Select or create a profile to continue</p>
        </div>

        {/* Profile list */}
        {profiles.length > 0 && (
          <div className="space-y-2 mb-6">
            {profiles.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border bg-card p-3 hover:bg-accent/50 transition-colors group"
              >
                <button
                  onClick={() => handleProfileClick(p.id)}
                  className="flex items-center gap-3 flex-1 text-left"
                >
                  <ProfileAvatar name={p.name} color={p.avatarColor} />
                  <div>
                    <p className="font-medium">{p.name}</p>
                    {p.hasPin && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Shield className="h-3 w-3" /> PIN protected
                      </p>
                    )}
                  </div>
                </button>

                {deleting === p.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 rounded-md hover:bg-red-100 text-red-500"
                      title="Confirm delete"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleting(null)}
                      className="p-1.5 rounded-md hover:bg-muted"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeleting(p.id)}
                    className="p-1.5 rounded-md hover:bg-muted opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete profile"
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Create profile form */}
        {showCreate ? (
          <form onSubmit={handleCreate} className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="font-medium">New Profile</h3>
            <div>
              <Input
                placeholder="Profile name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={20}
                autoFocus
              />
            </div>
            <div>
              <Input
                placeholder="Optional 4-digit PIN"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                type="password"
                inputMode="numeric"
                maxLength={4}
              />
              <p className="text-xs text-muted-foreground mt-1">Leave blank for no PIN</p>
            </div>
            {createError && <p className="text-sm text-red-500">{createError}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={creating} className="flex-1">
                {creating ? "Creating..." : "Create Profile"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowCreate(false);
                  setNewName("");
                  setNewPin("");
                  setCreateError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button onClick={() => setShowCreate(true)} variant="outline" className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            Create Profile
          </Button>
        )}
      </div>

      {/* PIN dialog */}
      {pinProfile && (
        <PinDialog
          profileName={pinProfile.name}
          onVerify={handlePinVerify}
          onCancel={() => setPinProfile(null)}
        />
      )}
    </div>
  );
}

export { ProfileAvatar };
