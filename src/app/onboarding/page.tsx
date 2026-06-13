"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Step = "check" | "upload" | "extracting" | "review" | "saving";

type Conflict = { field: string; candidates: string[]; chosen: string; reason: string };

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("check");
  const [hasModel, setHasModel] = useState<boolean | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [targetRole, setTargetRole] = useState("");
  const [progress, setProgress] = useState<string[]>([]);
  const [resumeJson, setResumeJson] = useState("");
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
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

  async function startImport() {
    if (files.length === 0) {
      setError("请先选择文件");
      return;
    }
    setError("");
    setStep("extracting");
    setProgress([`正在上传 ${files.length} 个文件并抽取，每个文件会单独调用模型，请耐心等待。`]);

    try {
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      const importRes = await fetch("/api/import", { method: "POST", body: fd });
      const importData = await importRes.json();
      if (!importRes.ok) throw new Error(importData.error ?? "导入失败");

      const lines = importData.results.map(
        (r: { filename: string; status: string; error?: string }) =>
          r.status === "ok" ? `完成：${r.filename} 抽取完成` : `失败：${r.filename}：${r.error}`
      );
      setProgress((p) => [...p, ...lines]);

      const okIds = importData.results
        .filter((r: { status: string }) => r.status === "ok")
        .map((r: { id: string }) => r.id);
      if (okIds.length === 0) throw new Error("所有文件都抽取失败");

      setProgress((p) => [...p, "正在合并多份材料。"]);
      const mergeRes = await fetch("/api/import/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentIds: okIds }),
      });
      const mergeData = await mergeRes.json();
      if (!mergeRes.ok) throw new Error(mergeData.error ?? "合并失败");

      setResumeJson(JSON.stringify(mergeData.resume, null, 2));
      setConflicts(mergeData.conflicts ?? []);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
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
      body: JSON.stringify({ save: true, resume: parsed, targetRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "保存失败");
      setStep("review");
      return;
    }
    router.push(`/resumes/${data.id}`);
  }

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1 className="page-title">创建基础简历</h1>
        <p className="page-description">
          上传多份简历材料，系统会抽取并合并为一份 JSON Resume 基础简历。保存前请人工核对事实。
        </p>
      </header>

      {error && <div className="ui-alert ui-alert-danger mb-4">{error}</div>}

      {step === "check" && hasModel === null && (
        <div className="ui-card ui-card-padding flex items-center gap-3 text-sm text-[var(--app-muted)]">
          <span className="ui-spinner" aria-hidden="true" />
          检查模型配置中。
        </div>
      )}

      {step === "check" && hasModel === false && (
        <div className="ui-alert ui-alert-warning">
          还没有可用的 Pi 模型配置。抽取简历需要调用模型，请先
          <Link href="/settings" className="ui-link mx-1">
            去设置页
          </Link>
          配置 Pi 账号和默认模型。
        </div>
      )}

      {step === "upload" && (
        <div className="space-y-4">
          <label className="ui-card ui-card-hover block cursor-pointer border-dashed p-8 text-center">
            <input
              type="file"
              multiple
              accept=".pdf,.md,.markdown,.txt,.json,.doc,.docx"
              className="hidden"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] text-sm font-bold text-[var(--app-accent-dark)]">
              DOC
            </span>
            <span className="mt-3 block text-sm font-semibold text-[var(--app-text)]">点击选择文件，可多选</span>
            <span className="mt-1 block text-xs text-[var(--app-muted)]">支持 PDF / MD / JSON / DOCX</span>
          </label>

          {files.length > 0 && (
            <ul className="space-y-2 text-sm">
              {files.map((f) => (
                <li key={f.name} className="ui-card ui-card-padding flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{f.name}</span>
                  <span className="shrink-0 text-xs text-[var(--app-muted)]">{(f.size / 1024).toFixed(0)} KB</span>
                </li>
              ))}
            </ul>
          )}

          <label className="ui-field">
            目标岗位（用于后续评估上下文）
            <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="ui-input" placeholder="例如：AI 产品经理" />
          </label>

          <button
            type="button"
            onClick={startImport}
            disabled={files.length === 0}
            className="ui-button ui-button-primary"
          >
            开始抽取
          </button>
        </div>
      )}

      {step === "extracting" && (
        <div className="ui-card ui-card-padding">
          <div className="mb-3 flex items-center gap-3 text-sm font-semibold">
            <span className="ui-spinner" aria-hidden="true" />
            处理中
          </div>
          <ul className="space-y-1 text-sm leading-6 text-[var(--app-muted)]">
            {progress.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {(step === "review" || step === "saving") && (
        <div className="space-y-4">
          {conflicts.length > 0 && (
            <div className="ui-alert ui-alert-warning">
              <h2 className="mb-2 text-sm font-semibold">
                合并时发现 {conflicts.length} 处冲突，已自动取舍，请核对：
              </h2>
              <ul className="space-y-2 text-xs leading-6">
                {conflicts.map((c, i) => (
                  <li key={i}>
                    <code className="font-mono">{c.field}</code>：候选 [{c.candidates.join(" / ")}]，选用「{c.chosen}」（{c.reason}）
                  </li>
                ))}
              </ul>
            </div>
          )}

          <label className="ui-field">
            审阅抽取结果，可直接编辑 JSON
            <textarea
              value={resumeJson}
              onChange={(e) => setResumeJson(e.target.value)}
              className="ui-textarea h-96 font-mono text-xs"
              spellCheck={false}
            />
          </label>

          <button
            type="button"
            onClick={save}
            disabled={step === "saving"}
            className="ui-button ui-button-primary"
          >
            {step === "saving" ? "保存中" : "保存为基础简历"}
          </button>
        </div>
      )}
    </div>
  );
}
