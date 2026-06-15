"use client";

import { useEffect, useState } from "react";
import { AgentConsole, useAgentRun } from "@/components/AgentConsole";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeleteAction } from "@/components/ui/delete-action";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";

type Job = { id: string; title?: string | null; company?: string | null; keywords?: unknown; createdAt: string };

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [rawText, setRawText] = useState("");
  const agent = useAgentRun();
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
    setError("");
    try {
      await agent.run("解析目标 JD", () =>
        fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawText }),
        })
      );
      setRawText("");
      await load();
    } catch {
      // 失败原因已在执行浮窗中展示
    }
  }

  async function remove(id: string) {
    await fetch(`/api/jobs?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1 className="page-title">目标 JD 管理</h1>
        <p className="page-description">目标 JD 是评估和定向优化的上下文。删除 JD 不会删除历史评估快照。</p>
      </header>

      {error && <Alert variant="destructive" className="mb-4">{error}</Alert>}

      <Card className="mb-6 space-y-3 p-5">
        <Textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="粘贴目标 JD 全文。保存时会调用 Pi Agent 抽取关键词。"
          className="h-48 text-sm"
        />
        <Button type="button" onClick={createJob} disabled={agent.busy}>
          {agent.busy ? "解析中" : "新增目标 JD"}
        </Button>
      </Card>

      <div className="space-y-3">
        {jobs.length === 0 ? (
          <EmptyState>暂无目标 JD。</EmptyState>
        ) : (
          jobs.map((j) => (
            <Card key={j.id} className="group relative p-5 pr-12 transition hover:border-[var(--app-border-strong)] hover:bg-[var(--app-surface-strong)]">
              <DeleteAction
                label={`删除 ${[j.company, j.title].filter(Boolean).join(" · ") || "未命名 JD"}`}
                confirmMessage="确定删除该目标 JD？历史评估会保留目标快照。"
                onClick={() => remove(j.id)}
              />
              <div>
                <div className="font-semibold tracking-[-0.01em]">
                  {[j.company, j.title].filter(Boolean).join(" · ") || "未命名 JD"}
                </div>
                <div className="mt-1 text-xs text-[var(--app-muted)]">
                  {new Date(j.createdAt).toLocaleString("zh-CN")}
                </div>
              </div>
              {j.keywords != null && (
                <pre className="mt-3 max-h-48 overflow-auto rounded-xl bg-[var(--app-surface-muted)] p-3 text-xs text-[var(--app-muted)]">
                  {JSON.stringify(j.keywords, null, 2)}
                </pre>
              )}
            </Card>
          ))
        )}
      </div>

      <AgentConsole run={agent} />
    </div>
  );
}
