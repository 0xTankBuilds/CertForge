"use client";

import { useRouter } from "next/navigation";
import { Search, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useTheme } from "next-themes";
import { useProfile } from "@/components/profiles/profile-provider";
import { CertSelector } from "@/components/cert/cert-selector";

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

export function Header() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { theme, setTheme } = useTheme();
  const { profile, setShowPicker } = useProfile();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim()) {
      router.push(`/chapters?q=${encodeURIComponent(query.trim())}`);
    }
  }

  const avatarBg = colorMap[profile?.avatarColor ?? ""] || "bg-primary";

  return (
    <header className="flex h-16 items-center justify-between border-b bg-background px-4 md:px-6 gap-2">
      {/* Search — hidden on mobile, shown on md+ */}
      <form onSubmit={handleSubmit} className="hidden md:flex w-full max-w-sm items-center gap-2">
        <Search className="h-4 w-4 text-muted-foreground shrink-0" />
        <Input
          placeholder="Search chapters, questions..."
          className="h-9 bg-transparent"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
      {/* Mobile search icon */}
      <Button variant="ghost" size="icon" className="md:hidden" onClick={handleSubmit} asChild>
        <form onSubmit={handleSubmit}>
          <Search className="h-5 w-5" />
        </form>
      </Button>

      {/* Actions */}
      <div className="flex items-center gap-1 md:gap-2">
        <CertSelector />

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title="Toggle theme"
          className="h-9 w-9"
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>

        {/* Profile button */}
        <button
          onClick={() => setShowPicker(true)}
          className="flex items-center gap-2 rounded-full hover:bg-muted p-1 pr-2 md:pr-3 transition-colors"
          title="Switch profile"
        >
          <div className={`h-7 w-7 md:h-8 md:w-8 rounded-full ${avatarBg} flex items-center justify-center text-xs md:text-sm font-medium text-white`}>
            {profile?.name?.charAt(0).toUpperCase() ?? "?"}
          </div>
          <span className="hidden md:inline text-sm font-medium max-w-[100px] truncate">
            {profile?.name ?? ""}
          </span>
        </button>
      </div>
    </header>
  );
}
