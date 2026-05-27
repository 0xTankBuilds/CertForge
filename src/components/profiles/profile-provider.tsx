"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

interface Profile {
  id: string;
  name: string;
  avatarColor: string;
  hasPin: boolean;
}

interface ProfileContextValue {
  profile: Profile | null;
  profiles: Profile[];
  loading: boolean;
  showPicker: boolean;
  setShowPicker: (show: boolean) => void;
  selectProfile: (id: string, pin?: string) => Promise<boolean>;
  createProfile: (name: string, pin?: string) => Promise<Profile | null>;
  deleteProfile: (id: string) => Promise<boolean>;
  refreshProfiles: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue>({
  profile: null,
  profiles: [],
  loading: true,
  showPicker: false,
  setShowPicker: () => {},
  selectProfile: async () => false,
  createProfile: async () => null,
  deleteProfile: async () => false,
  refreshProfiles: async () => {},
});

export function useProfile() {
  return useContext(ProfileContext);
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);

  const refreshProfiles = useCallback(async () => {
    try {
      const res = await fetch("/api/profiles");
      const data = await res.json();
      setProfiles(data.profiles ?? []);
      return data.profiles ?? [];
    } catch {
      return [];
    }
  }, []);

  // Initialize: load active profile from localStorage
  useEffect(() => {
    async function init() {
      const savedId = localStorage.getItem("activeProfileId");
      const allProfiles = await refreshProfiles() as Profile[];

      if (savedId && allProfiles.some((p: Profile) => p.id === savedId)) {
        const found = allProfiles.find((p: Profile) => p.id === savedId)!;
        // If it has PIN, we need to re-verify on page load
        if (found.hasPin) {
          // Saved session with PIN — user has already verified this session
          // We trust localStorage for UX (convenience > security for local app)
          setProfile(found);
        } else {
          setProfile(found);
        }
      }

      if (!savedId || allProfiles.length === 0) {
        setShowPicker(true);
      }

      setLoading(false);
    }
    init();
  }, [refreshProfiles]);

  // Persist active profile
  useEffect(() => {
    if (profile) {
      localStorage.setItem("activeProfileId", profile.id);
    } else {
      localStorage.removeItem("activeProfileId");
    }
  }, [profile]);

  const selectProfile = useCallback(async (id: string, pin?: string): Promise<boolean> => {
    const target = profiles.find((p) => p.id === id);
    if (!target) return false;

    // If PIN-protected and no PIN provided, return false (caller shows PIN dialog)
    if (target.hasPin && !pin) {
      return false;
    }

    // Verify PIN if needed
    if (target.hasPin && pin) {
      try {
        const res = await fetch("/api/profiles/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profileId: id, pin }),
        });
        const data = await res.json();
        if (!data.valid) return false;
      } catch {
        return false;
      }
    }

    setProfile(target);
    setShowPicker(false);
    return true;
  }, [profiles]);

  const createProfile = useCallback(async (name: string, pin?: string): Promise<Profile | null> => {
    try {
      const res = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, pin: pin || undefined }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create profile");
      }
      const data = await res.json();
      const newProfile = data.profile;
      setProfiles((prev) => [...prev, newProfile]);
      setProfile(newProfile);
      setShowPicker(false);
      return newProfile;
    } catch {
      return null;
    }
  }, []);

  const deleteProfile = useCallback(async (id: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/profiles/${id}`, { method: "DELETE" });
      if (!res.ok) return false;
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      if (profile?.id === id) {
        setProfile(null);
        setShowPicker(true);
      }
      return true;
    } catch {
      return false;
    }
  }, [profile]);

  return (
    <ProfileContext.Provider
      value={{
        profile,
        profiles,
        loading,
        showPicker,
        setShowPicker,
        selectProfile,
        createProfile,
        deleteProfile,
        refreshProfiles,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}
