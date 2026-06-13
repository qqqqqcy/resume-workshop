"use client";

import { useEffect, useState } from "react";

type Job = { id: string; title?: string | null; company?: string | null; keywords?: unknown; createdAt: string };

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [rawText, setRawText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/jobs");
    setJobs(res.ok ? await res.json() : []);
  }

  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);

  async function createJob() {
    if (!rawText.trim()) {
      setError("请粘贴 JD 文本");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "新增失败");
      setRawText("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("确定删除该目标 JD？历史评估会保留目标快照。")) return;
    await fetch(`/api/jobs?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1 className="page-title">目标 JD 管理</h1>
        <p className="page-description">目标 JD 是评估和定向优化的上下文。删除 JD 不会删除历史评估快照。</p>
      </header>

      {error && <div className="ui-alert ui-alert-danger mb-4">{error}</div>}

      <div className="ui-card ui-card-padding mb-6 space-y-3">
        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="粘贴目标 JD 全文。保存时会调用 Pi Agent 抽取关键词。"
          className="ui-textarea h-48 text-sm"
        />
        <button type="button" onClick={createJob} disabled={busy} className="ui-button ui-button-primary">
          {busy ? "解析中" : "新增目标 JD"}
        </button>
      </div>

      <div className="space-y-3">
        {jobs.length === 0 ? (
          <div className="ui-empty">暂无目标 JD。</div>
        ) : (
          jobs.map((j) => (
            <div key={j.id} className="ui-card ui-card-padding">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold tracking-[-0.01em]">
                    {[j.company, j.title].filter(Boolean).join(" · ") || "未命名 JD"}
                  </div>
                  <div className="mt-1 text-xs text-[var(--app-muted)]">
                    {new Date(j.createdAt).toLocaleString("zh-CN")}
                  </div>
                </div>
                <button type="button" onClick={() => remove(j.id)} className="ui-button ui-button-secondary px-3 py-2 text-xs">
                  删除
                </button>
              </div>
              {j.keywords != null && (
                <pre className="mt-3 max-h-48 overflow-auto rounded-xl bg-[var(--app-surface-muted)] p-3 text-xs text-[var(--app-muted)]">
                  {JSON.stringify(j.keywords, null, 2)}
                </pre>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
