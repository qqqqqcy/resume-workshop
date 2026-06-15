"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AgentConsole, useAgentRun } from "@/components/AgentConsole";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

type Step = "check" | "upload" | "review" | "saving";

type Conflict = { field: string; candidates: string[]; chosen: string; reason: string };
type FileResult = { id: string; filename: string; status: "ok" | "error"; error?: string };
type ImportResult = {
  resume: unknown;
  conflicts?: Conflict[];
  results?: FileResult[];
  documentIds?: string[];
};

type FileEntry = { key: string; file: File };

const ACCEPTED_EXT = ["pdf", "doc", "docx", "md", "markdown", "txt", "json"];
const ACCEPT_ATTR = ".pdf,.doc,.docx,.md,.markdown,.txt,.json";

function extOf(name: string) {
  return name.toLowerCase().split(".").pop() ?? "";
}

function extLabel(name: string) {
  const ext = extOf(name);
  if (ext === "markdown" || ext === "md") return "MD";
  if (ext === "doc" || ext === "docx") return "DOC";
  return ext.toUpperCase().slice(0, 4) || "?";
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function OnboardingPage() {
  const router = useRouter();
  const agent = useAgentRun();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("check");
  const [hasModel, setHasModel] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [resumeJson, setResumeJson] = useState("");
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [fileResults, setFileResults] = useState<FileResult[]>([]);
  const [docIds, setDocIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/pi/status")
      .then((r) => r.json())
      .then((status: { availableModelCount?: number }) => {
        const ok = (status.availableModelCount ?? 0) > 0;
        setHasModel(ok);
        if (ok) setStep("upload");
      });
  }, []);

  function addFiles(list: FileList | File[]) {
    const rejected: string[] = [];
    const accepted: FileEntry[] = [];
    for (const file of Array.from(list)) {
      if (!ACCEPTED_EXT.includes(extOf(file.name))) {
        rejected.push(file.name);
        continue;
      }
      accepted.push({ key: `${file.name}-${file.size}-${file.lastModified}`, file });
    }
    setEntries((prev) => {
      const seen = new Set(prev.map((e) => e.key));
      return [...prev, ...accepted.filter((e) => !seen.has(e.key))];
    });
    setNotice(rejected.length ? `已忽略不支持的文件：${rejected.join("、")}` : "");
    if (accepted.length) setError("");
  }

  function removeEntry(key: string) {
    setEntries((prev) => prev.filter((e) => e.key !== key));
  }

  async function startImport() {
    if (entries.length === 0) {
      setError("请先选择文件");
      return;
    }
    setError("");
    setNotice("");
    const fd = new FormData();
    entries.forEach((e) => fd.append("files", e.file));
    try {
      const data = await agent.run<ImportResult>("抽取并生成简历", () =>
        fetch("/api/import", { method: "POST", body: fd })
      );
      setResumeJson(JSON.stringify(data.resume, null, 2));
      setConflicts(data.conflicts ?? []);
      setFileResults(data.results ?? []);
      setDocIds(data.documentIds ?? []);
      setStep("review");
    } catch {
      // 详细原因已在浮窗中展示，保留在上传页以便重试
      setStep("upload");
    }
  }

  async function save() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(resumeJson);
    } catch {
      setError("JSON 格式错误，请检查后再保存");
      return;
    }
    setError("");
    setStep("saving");
    const res = await fetch("/api/import/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ save: true, resume: parsed, targetRole, documentIds: docIds }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "保存失败");
      setStep("review");
      return;
    }
    router.push(`/resumes/${data.id}`);
  }

  async function createBlank() {
    setError("");
    const res = await fetch("/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "基础简历", targetRole, resume: { basics: { name: "新建简历" } } }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "创建失败");
      return;
    }
    router.push(`/resumes/${data.id}`);
  }

  const okCount = fileResults.filter((r) => r.status === "ok").length;
  const errResults = fileResults.filter((r) => r.status === "error");

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1 className="page-title">创建基础简历</h1>
        <p className="page-description">
          上传一份或多份简历材料（PDF / Word / Markdown / JSON / TXT），系统会逐个抽取并合并为一份 JSON Resume。保存前请人工核对事实。
        </p>
      </header>

      {error && <Alert variant="destructive" className="mb-4">{error}</Alert>}

      {step === "check" && hasModel === null && (
        <Card>
          <CardContent className="flex items-center gap-3 p-5 text-sm text-[var(--app-muted)]">
            <Spinner />
            检查模型配置中。
          </CardContent>
        </Card>
      )}

      {step === "check" && hasModel === false && (
        <Alert variant="warning">
          还没有可用的 Pi 模型配置。抽取简历需要调用模型，请先
          <Button asChild variant="link" className="mx-1 inline-flex">
            <Link href="/settings">去设置页</Link>
          </Button>
          配置 Pi 账号和默认模型。
        </Alert>
      )}

      {step === "upload" && (
        <div className="space-y-4">
          <Card
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`block cursor-pointer border-dashed p-8 text-center transition-colors ${
              dragging ? "border-[var(--app-accent)] bg-[var(--app-surface-muted)]" : "hover:-translate-y-px hover:border-[var(--app-border-strong)] hover:shadow-[var(--shadow-hover)]"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTR}
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files ?? []);
                e.target.value = "";
              }}
            />
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] text-2xl text-[var(--app-accent-dark)]">
              ↑
            </span>
            <span className="mt-3 block text-sm font-semibold text-[var(--app-text)]">拖拽文件到此处，或点击选择</span>
            <span className="mt-1 block text-xs text-[var(--app-muted)]">
              支持 PDF / Word / Markdown / JSON / TXT，可一次选择多个，也可多次追加
            </span>
          </Card>

          {notice && <Alert variant="warning" className="text-xs">{notice}</Alert>}

          {entries.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs text-[var(--app-muted)]">
                <span>已选择 {entries.length} 个文件</span>
                <Button type="button" onClick={() => setEntries([])} variant="link">
                  全部清除
                </Button>
              </div>
              <ul className="space-y-2 text-sm">
                {entries.map((e) => (
                  <Card as="li" key={e.key} className="flex items-center gap-3 p-5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] text-[10px] font-bold text-[var(--app-accent-dark)]">
                      {extLabel(e.file.name)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{e.file.name}</span>
                    <span className="shrink-0 text-xs text-[var(--app-muted)]">{formatSize(e.file.size)}</span>
                    <button
                      type="button"
                      aria-label={`移除 ${e.file.name}`}
                      onClick={() => removeEntry(e.key)}
                      className="shrink-0 rounded px-1 text-[var(--app-faint)] hover:text-red-600"
                    >
                      ×
                    </button>
                  </Card>
                ))}
              </ul>
            </div>
          )}

          <Label>
            目标岗位（用于后续评估上下文，可选）
            <Input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="例如：前端开发工程师"
            />
          </Label>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={startImport}
              disabled={entries.length === 0 || agent.busy}
            >
              {agent.busy
                ? "处理中…"
                : entries.length > 0
                ? `开始抽取并生成（${entries.length} 个文件）`
                : "开始抽取并生成"}
            </Button>
            <Button type="button" onClick={createBlank} disabled={agent.busy} variant="ghost">
              跳过，创建空白简历
            </Button>
          </div>
        </div>
      )}

      {(step === "review" || step === "saving") && (
        <div className="space-y-4">
          <Alert className="text-xs">
            已根据 {docIds.length} 份材料生成简历（成功 {okCount} 份{errResults.length ? `，失败 ${errResults.length} 份` : ""}）。请核对内容，可直接编辑下方 JSON 后保存。
          </Alert>

          {errResults.length > 0 && (
            <Alert variant="warning">
              <h2 className="mb-2 text-sm font-semibold">以下文件抽取失败，未纳入合并：</h2>
              <ul className="space-y-1 text-xs leading-6">
                {errResults.map((r, i) => (
                  <li key={i}>
                    <span className="font-medium">{r.filename}</span>：{r.error}
                  </li>
                ))}
              </ul>
            </Alert>
          )}

          {conflicts.length > 0 && (
            <Alert variant="warning">
              <h2 className="mb-2 text-sm font-semibold">合并时发现 {conflicts.length} 处冲突，已自动取舍，请核对：</h2>
              <ul className="space-y-2 text-xs leading-6">
                {conflicts.map((c, i) => (
                  <li key={i}>
                    <code className="font-mono">{c.field}</code>：候选 [{c.candidates.join(" / ")}]，选用「{c.chosen}」（{c.reason}）
                  </li>
                ))}
              </ul>
            </Alert>
          )}

          <Label>
            审阅抽取结果，可直接编辑 JSON
            <Textarea
              value={resumeJson}
              onChange={(e) => setResumeJson(e.target.value)}
              className="h-96 font-mono text-xs"
              spellCheck={false}
            />
          </Label>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={save} disabled={step === "saving"}>
              {step === "saving" ? "保存中" : "保存为基础简历"}
            </Button>
            <Button
              type="button"
              onClick={() => setStep("upload")}
              disabled={step === "saving"}
              variant="ghost"
            >
              返回重新上传
            </Button>
          </div>
        </div>
      )}

      <AgentConsole run={agent} />
    </div>
  );
}
