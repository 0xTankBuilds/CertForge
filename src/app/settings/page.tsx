"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sparkles,
  RefreshCw,
  Globe,
  Loader2,
  CheckCircle,
  AlertCircle,
  Server,
  HelpCircle,
  Table2,
  Smartphone,
  QrCode,
  Trash2,
} from "lucide-react";
import { useCert } from "@/components/cert/cert-provider";
import { getArticles, getDomainChapters } from "@/lib/cert-data";

const LS_KEY = "ollamaHost";

type ArticleStatus = "pending" | "generating" | "done" | "exists" | { error: string };

interface Domain {
  id: string;
  name: string;
  description: string;
  weight: number;
  moduleId: string;
}

export default function SettingsPage() {
  const { selectedCert } = useCert();
  const certCode = selectedCert?.code ?? "az-104";
  const AZ104_ARTICLES = getArticles(certCode);
  const AZ104_DOMAIN_CHAPTERS = getDomainChapters(certCode);

  const [ollamaHost, setOllamaHost] = useState("http://localhost:11434");
  const [saved, setSaved] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [results, setResults] = useState<Record<string, ArticleStatus>>({});
  const [error, setError] = useState<string | null>(null);

  // Question stats state
  const [stats, setStats] = useState<{
    total: number;
    byDomain: Array<{ domain_id: string; count: number; name: string }>;
    byDifficulty: Array<{ difficulty: string; count: number }>;
    crossTab: Array<{ domain_id: string; domain_name: string; difficulty: string; count: number }>;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Question generation state
  const [domains, setDomains] = useState<Domain[]>([]);
  const [qCount, setQCount] = useState(5);
  const [qDomain, setQDomain] = useState("");
  const [qDifficulty, setQDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [qGenerating, setQGenerating] = useState(false);
  const [qResult, setQResult] = useState<{ message: string; saved: number; total: number } | null>(null);

  // Device pairing state
  const [profiles, setProfiles] = useState<Array<{ id: string; name: string; hasPin: boolean; avatarColor: string }>>([]);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [pairPin, setPairPin] = useState("");
  const [pairPinError, setPairPinError] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairedDevices, setPairedDevices] = useState<Array<{ id: string; deviceName: string | null; status: string; lastUsedAt: number | null }>>([]);
  const [pairError, setPairError] = useState<string | null>(null);
  const [pairDone, setPairDone] = useState(false);

  // Load saved Ollama URL, fetch domains, question stats, profiles, and paired devices
  useEffect(() => {
    const savedUrl = localStorage.getItem(LS_KEY);
    if (savedUrl) setOllamaHost(savedUrl);
    fetch("/api/domains").then((r) => r.json()).then((d) => setDomains(d.domains ?? [])).catch(() => {});
    fetch("/api/questions").then((r) => r.json()).then((d) => { setStats(d); setStatsLoading(false); }).catch(() => setStatsLoading(false));
    fetch("/api/profiles").then((r) => r.json()).then((data) => {
      const ps = (data.profiles || []).map((p: { id: string; name: string; hasPin: boolean; avatarColor: string }) => ({
        id: p.id, name: p.name, hasPin: p.hasPin, avatarColor: p.avatarColor,
      }));
      setProfiles(ps);
      if (ps.length > 0) setSelectedProfileId(ps[0].id);
    }).catch(() => {});
  }, []);

  // Fetch paired devices when selected profile changes
  useEffect(() => {
    if (selectedProfileId) {
      fetchPairedDevices(selectedProfileId);
      setQrDataUrl(null);
      setPairDone(false);
      setPairError(null);
    }
  }, [selectedProfileId]);

  function fetchPairedDevices(profileId: string) {
    if (!profileId) return;
    fetch(`/api/devices?profileId=${profileId}`)
      .then((r) => r.json())
      .then((d) => setPairedDevices(d.devices?.filter((dev: { status: string }) => dev.status === "active") ?? []))
      .catch(() => {});
  }

  function saveOllamaHost() {
    localStorage.setItem(LS_KEY, ollamaHost);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function generateSingle(articleId: string) {
    setResults((r) => ({ ...r, [articleId]: "generating" }));
    try {
      const res = await fetch("/api/study-guides/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId, ollamaHost }),
      });
      if (res.ok) {
        setResults((r) => ({ ...r, [articleId]: "done" }));
      } else {
        const data = await res.json().catch(() => ({ error: "Unknown error" }));
        setResults((r) => ({ ...r, [articleId]: { error: data.error || `HTTP ${res.status}` } }));
      }
    } catch {
      setResults((r) => ({ ...r, [articleId]: { error: "Network error" } }));
    }
  }

  async function handleGenerateAll() {
    setGenerating(true);
    setError(null);
    setProgress({ current: 0, total: AZ104_ARTICLES.length });

    for (let i = 0; i < AZ104_ARTICLES.length; i++) {
      const article = AZ104_ARTICLES[i];
      await generateSingle(article.id);
      setProgress({ current: i + 1, total: AZ104_ARTICLES.length });
    }

    setGenerating(false);
    setProgress(null);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setError(null);
    setResults({});

    try {
      const res = await fetch("/api/study-guides/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ollamaHost }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Refresh failed");
      }
    } catch {
      setError("Failed to start refresh");
    }

    // Poll for completion — wait then regenerate client-side tracking
    setProgress({ current: 0, total: AZ104_ARTICLES.length });

    for (let i = 0; i < AZ104_ARTICLES.length; i++) {
      const article = AZ104_ARTICLES[i];
      await generateSingle(article.id);
      setProgress({ current: i + 1, total: AZ104_ARTICLES.length });
    }

    setRefreshing(false);
    setProgress(null);
  }

  // ─── Device Pairing Handlers ─────────────────────────────────────────────

  async function handlePairDevice() {
    if (!selectedProfileId) {
      setPairError("Select a profile first");
      return;
    }
    setPairingLoading(true);
    setPairError(null);
    setQrDataUrl(null);
    setPairDone(false);

    try {
      const res = await fetch("/api/devices/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: selectedProfileId,
          deviceName: deviceName.trim() || undefined,
          pin: pairPin || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPairError(data.error || "Failed to generate pairing code");
        return;
      }

      // Build QR payload
      const qrPayload = JSON.stringify({
        url: window.location.origin,
        setupToken: data.setupToken,
        profileId: data.profile.id,
        profileName: data.profile.name,
      });

      // Generate QR code data URL
      const QRCode = (await import("qrcode")).default;
      const dataUrl = await QRCode.toDataURL(qrPayload, {
        width: 256,
        margin: 2,
        color: { dark: "#000000", light: "#ffffff" },
      });
      setQrDataUrl(dataUrl);

      // Auto-refresh QR after 4 minutes (token expires at 5 min)
      setTimeout(() => {
        setQrDataUrl((prev) => prev === dataUrl ? null : prev);
        setPairError("QR code expired. Generate a new one.");
      }, 240000);
    } catch {
      setPairError("Failed to connect to server");
    } finally {
      setPairingLoading(false);
    }
  }

  async function handleRevokeDevice(apiToken: string) {
    try {
      const res = await fetch(`/api/devices/${apiToken}`, { method: "DELETE" });
      if (res.ok) {
        fetchPairedDevices(selectedProfileId);
      }
    } catch {}
  }

  const doneCount = Object.values(results).filter((s) => s === "done").length;
  const errorEntries = Object.values(results).filter((s) => typeof s === "object" && "error" in s) as { error: string }[];
  const errorCount = errorEntries.length;
  const firstError = errorEntries[0]?.error;
  const busy = generating || refreshing;

  async function handleGenerateQuestions() {
    setQGenerating(true);
    setQResult(null);
    setError(null);

    try {
      const res = await fetch("/api/questions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          count: qCount,
          domainId: qDomain || undefined,
          difficulty: qDifficulty,
          ollamaHost,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setQResult({ message: data.message, saved: data.saved, total: data.total });
        // Refresh stats
        fetch("/api/questions").then((r) => r.json()).then((d) => setStats(d)).catch(() => {});
      } else {
        setError(data.error || "Failed to generate questions");
      }
    } catch {
      setError("Failed to connect to the server");
    } finally {
      setQGenerating(false);
    }
  }

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Configure your study environment</p>
      </div>

      {/* Ollama URL */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Server className="h-5 w-5 text-muted-foreground" />
            Ollama Connection
          </CardTitle>
          <CardDescription>
            URL of your local Ollama instance for AI study guide generation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={ollamaHost}
              onChange={(e) => setOllamaHost(e.target.value)}
              placeholder="http://localhost:11434"
              className="font-mono text-sm"
            />
            <Button onClick={saveOllamaHost} variant="outline" className="shrink-0">
              {saved ? (
                <><CheckCircle className="h-4 w-4 mr-1 text-green-500" /> Saved</>
              ) : (
                "Save"
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            In Docker, set this to <code className="text-xs bg-muted px-1 rounded">http://host.docker.internal:11434</code> (macOS/Windows) or your host IP (Linux)
          </p>
        </CardContent>
      </Card>

      <Separator />

      {/* Study Guides */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-muted-foreground" />
            AI Study Guides
          </CardTitle>
          <CardDescription>
            Generate or refresh AI-powered study guides for all articles
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Generate All */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-sm">Generate Missing Guides</p>
              <p className="text-xs text-muted-foreground">
                Creates study guides for articles that don&apos;t have one yet
              </p>
            </div>
            <Button
              onClick={handleGenerateAll}
              disabled={busy}
            >
              {generating ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Generating...</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-1" /> Generate All</>
              )}
            </Button>
          </div>

          <Separator />

          {/* Refresh All */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-sm">Refresh All Guides</p>
              <p className="text-xs text-muted-foreground">
                Re-fetches all articles from Microsoft Learn and regenerates every study guide
              </p>
            </div>
            <Button
              onClick={handleRefresh}
              disabled={busy}
              variant="secondary"
            >
              {refreshing ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Refreshing...</>
              ) : (
                <><RefreshCw className="h-4 w-4 mr-1" /> Refresh All</>
              )}
            </Button>
          </div>

          {/* Progress */}
          {progress && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Processing {progress.current} of {progress.total}
                </span>
                <Badge variant="secondary">
                  {doneCount} done
                  {errorCount > 0 && ` · ${errorCount} failed`}
                </Badge>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-2 rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              {errorCount > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-red-500">
                    {errorCount} article{errorCount > 1 ? "s" : ""} failed.
                  </p>
                  {firstError && (
                    <p className="text-xs text-red-400 bg-red-50 dark:bg-red-950 rounded px-2 py-1">
                      {firstError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950 rounded-lg p-3">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Question Generation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <HelpCircle className="h-5 w-5 text-muted-foreground" />
            Generate Practice Questions
          </CardTitle>
          <CardDescription>
            Create new exam-style questions via AI
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {/* Count */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Number of questions</label>
              <Input
                type="number"
                min={1}
                max={20}
                value={qCount}
                onChange={(e) => setQCount(Math.min(20, Math.max(1, parseInt(e.target.value) || 1)))}
              />
            </div>

            {/* Domain */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Domain</label>
              <select
                value={qDomain}
                onChange={(e) => setQDomain(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">All domains</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            {/* Difficulty */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Difficulty</label>
              <select
                value={qDifficulty}
                onChange={(e) => setQDifficulty(e.target.value as "easy" | "medium" | "hard")}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              Questions are generated via Ollama and saved to your local database
            </p>
            <Button onClick={handleGenerateQuestions} disabled={qGenerating}>
              {qGenerating ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Generating...</>
              ) : (
                <><Sparkles className="h-4 w-4 mr-1" /> Generate</>
              )}
            </Button>
          </div>

          {qResult && (
            <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 dark:bg-green-950 rounded-lg p-3">
              <CheckCircle className="h-4 w-4 shrink-0" />
              {qResult.message}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Question Stats Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Table2 className="h-5 w-5 text-muted-foreground" />
            Question Summary
          </CardTitle>
          <CardDescription>
            Overview of all practice questions grouped by domain and difficulty
          </CardDescription>
        </CardHeader>
        <CardContent>
          {statsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : stats && stats.total > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 pr-4 font-medium text-muted-foreground">Domain</th>
                    <th className="text-right py-2 px-2 font-medium text-muted-foreground">Easy</th>
                    <th className="text-right py-2 px-2 font-medium text-muted-foreground">Medium</th>
                    <th className="text-right py-2 px-2 font-medium text-muted-foreground">Hard</th>
                    <th className="text-right py-2 pl-2 font-medium text-muted-foreground">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const domainNames = [...new Set(stats.crossTab.map((c) => c.domain_name))];
                    const difficulties = ["easy", "medium", "hard"];

                    const getCount = (domainName: string, difficulty: string) => {
                      const entry = stats.crossTab.find((c) => c.domain_name === domainName && c.difficulty === difficulty);
                      return entry?.count ?? 0;
                    };

                    const difficultyTotals: Record<string, number> = { easy: 0, medium: 0, hard: 0 };

                    return (
                      <>
                        {domainNames.map((name) => {
                          const easy = getCount(name, "easy");
                          const medium = getCount(name, "medium");
                          const hard = getCount(name, "hard");
                          const total = easy + medium + hard;
                          difficultyTotals.easy += easy;
                          difficultyTotals.medium += medium;
                          difficultyTotals.hard += hard;

                          return (
                            <tr key={name} className="border-b last:border-b-0">
                              <td className="py-2 pr-4 text-left">{name}</td>
                              <td className="py-2 px-2 text-right tabular-nums">{easy || "-"}</td>
                              <td className="py-2 px-2 text-right tabular-nums">{medium || "-"}</td>
                              <td className="py-2 px-2 text-right tabular-nums">{hard || "-"}</td>
                              <td className="py-2 pl-2 text-right tabular-nums font-medium">{total}</td>
                            </tr>
                          );
                        })}
                        {/* Summary row */}
                        <tr className="border-t-2 font-medium">
                          <td className="py-2 pr-4 text-left">Total</td>
                          <td className="py-2 px-2 text-right tabular-nums">{difficultyTotals.easy || "-"}</td>
                          <td className="py-2 px-2 text-right tabular-nums">{difficultyTotals.medium || "-"}</td>
                          <td className="py-2 px-2 text-right tabular-nums">{difficultyTotals.hard || "-"}</td>
                          <td className="py-2 pl-2 text-right tabular-nums">{stats.total}</td>
                        </tr>
                      </>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No questions yet. Generate some practice questions above.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Device Pairing */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Smartphone className="h-5 w-5 text-muted-foreground" />
            Device Pairing
          </CardTitle>
          <CardDescription>
            Pair a companion Android app to sync progress over your home network
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Profile selector */}
          <div className="flex items-end gap-3">
            <div className="space-y-1.5 flex-1">
              <label className="text-sm font-medium">Profile</label>
              <select
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Select a profile</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.hasPin ? " (PIN protected)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 flex-1">
              <label className="text-sm font-medium">Device name (optional)</label>
              <Input
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder="e.g. Samsung Galaxy S25"
                className="text-sm"
              />
            </div>
          </div>

          {/* PIN input for protected profiles */}
          {profiles.find((p) => p.id === selectedProfileId)?.hasPin && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Profile PIN</label>
              <Input
                type="password"
                value={pairPin}
                onChange={(e) => { setPairPin(e.target.value); setPairPinError(""); }}
                placeholder="Enter 4-digit PIN"
                className="text-sm max-w-[200px]"
                maxLength={4}
              />
              {pairPinError && <p className="text-xs text-red-500">{pairPinError}</p>}
            </div>
          )}

          {/* QR Code display */}
          {qrDataUrl && (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="bg-white rounded-xl p-3 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrDataUrl} alt="Pairing QR Code" className="w-48 h-48" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-sm font-medium">Scan with Android app</p>
                <p className="text-xs text-muted-foreground">
                  Open the companion app and scan this QR code to pair.
                  <br />
                  Code expires in 5 minutes.
                </p>
              </div>
            </div>
          )}

          {pairError && (
            <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950 rounded-lg p-3">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {pairError}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button onClick={handlePairDevice} disabled={pairingLoading || !selectedProfileId}>
              {pairingLoading ? (
                <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Generating...</>
              ) : (
                <><QrCode className="h-4 w-4 mr-1" /> Generate QR Code</>
              )}
            </Button>
            {qrDataUrl && (
              <Button variant="outline" onClick={() => { setQrDataUrl(null); setPairDone(true); }}>
                Done pairing
              </Button>
            )}
          </div>

          {/* Paired devices */}
          {pairedDevices.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="text-sm font-medium mb-2">Paired Devices</p>
                <div className="space-y-2">
                  {pairedDevices.map((dev) => (
                    <div key={dev.id} className="flex items-center justify-between text-sm bg-muted/50 rounded-lg px-3 py-2">
                      <div className="flex items-center gap-2">
                        <Smartphone className="h-4 w-4 text-muted-foreground" />
                        <span>{dev.deviceName || "Unknown device"}</span>
                        {dev.lastUsedAt && (
                          <span className="text-xs text-muted-foreground">
                            Last seen {new Date(dev.lastUsedAt * 1000).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-red-500"
                        onClick={() => handleRevokeDevice(dev.id)}
                        title="Revoke device"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Separator />

      {/* Article status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Globe className="h-5 w-5 text-muted-foreground" />
            Article Overview
          </CardTitle>
          <CardDescription>
            {AZ104_ARTICLES.length} articles across {AZ104_DOMAIN_CHAPTERS.length} domains
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {AZ104_DOMAIN_CHAPTERS.map((domain) => {
              const articles = AZ104_ARTICLES.filter((a) => a.domainId === domain.id);
              const domainResults = articles.map((a) => results[a.id]);
              const domainDone = domainResults.filter((s) => s === "done" || s === "generating").length;

              return (
                <div key={domain.id} className="flex items-center justify-between py-1.5 text-sm">
                  <span className="text-muted-foreground truncate">{domain.title}</span>
                  <span className="text-xs font-medium shrink-0 ml-2">
                    {domainDone}/{articles.length}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
