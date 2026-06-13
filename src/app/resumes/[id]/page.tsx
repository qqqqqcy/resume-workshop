"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import { StepTimeline, readStepStream, type Step } from "@/components/StepTimeline";
import { EntryDiffView } from "@/components/EntryDiffView";
import type { JsonResume } from "@/lib/resume/schema";

type ResumeDto = {
  id: string;
  kind: string;
  title: string;
  parentId: string | null;
  targetRole?: string | null;
  targetRoleNotes?: string | null;
  targetJobId?: string | null;
  resume: JsonResume;
};

type Job = { id: string; title?: string | null; company?: string | null };
type Evaluation = { id: string; totalScore: number; summary: string; result: EvaluationResult; createdAt: string; jobLabel?: string | null };
type EvaluationResult = {
  totalScore: number;
  summary: string;
  targetSummary: string;
  dimensions: Array<{ key: string; name: string; score: number; evidence: string[]; issues: string[]; suggestions: string[] }>;
  priorityIssues: Array<{ id: string; severity: string; scopePath?: string; problem: string; recommendation: string }>;
  gapItems: Array<{ skill: string; status: string; evidence: string; suggestedProjectDirection?: string }>;
};
type DiffRecord = { id: string; path: string; before: unknown; after: unknown; reason: string; status: string; blockedReason?: string | null };

type ViewMode = "structured" | "json";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="ui-card ui-card-padding">
      <h2 className="mb-3 text-sm font-semibold tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}

function renderList(items: unknown[] | undefined, fallback: string) {
  if (!items?.length) return <div className="text-sm text-[var(--app-muted)]">{fallback}</div>;
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <pre key={i} className="overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--app-surface-muted)] p-3 font-mono text-xs leading-6 text-[var(--app-muted)]">
          {JSON.stringify(item, null, 2)}
        </pre>
      ))}
    </div>
  );
}

function StructuredPreview({ resume }: { resume: JsonResume }) {
  return (
    <div className="space-y-4">
      <Section title="基础信息">
        <div className="space-y-2 text-sm leading-7 text-[var(--app-muted)]">
          <div className="text-lg font-semibold text-[var(--app-text)]">{resume.basics?.name || "未填写姓名"}</div>
          {resume.basics?.label && <div>{resume.basics.label}</div>}
          {resume.basics?.email && <div>邮箱：{resume.basics.email}</div>}
          {resume.basics?.phone && <div>电话：{resume.basics.phone}</div>}
          {resume.basics?.summary && <p>{resume.basics.summary}</p>}
        </div>
      </Section>
      <Section title="工作经历">{renderList(resume.work, "暂无工作经历")}</Section>
      <Section title="项目经历">{renderList(resume.projects, "暂无项目经历")}</Section>
      <Section title="教育经历">{renderList(resume.education, "暂无教育经历")}</Section>
      <Section title="技能">{renderList(resume.skills, "暂无技能")}</Section>
    </div>
  );
}

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-700";
  if (score >= 60) return "text-amber-700";
  return "text-rose-700";
}

export default function ResumeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<ResumeDto | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [selectedEvaluationId, setSelectedEvaluationId] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("structured");
  const [draft, setDraft] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [targetRoleNotes, setTargetRoleNotes] = useState("");
  const [jobId, setJobId] = useState("");
  const [customTarget, setCustomTarget] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [scope, setScope] = useState("whole");
  const [customGoal, setCustomGoal] = useState("");
  const [diffs, setDiffs] = useState<DiffRecord[]>([]);
  const [gapResult, setGapResult] = useState<unknown>(null);

  const load = useCallback(async () => {
    const [resumeRes, jobsRes, evalRes] = await Promise.all([
      fetch(`/api/resumes/${id}`),
      fetch("/api/jobs"),
      fetch(`/api/resumes/${id}/evaluations`),
    ]);
    if (resumeRes.ok) {
      const dto: ResumeDto = await resumeRes.json();
      setData(dto);
      setDraft(JSON.stringify(dto.resume, null, 2));
      setTargetRole(dto.targetRole ?? "");
      setTargetRoleNotes(dto.targetRoleNotes ?? "");
    }
    if (jobsRes.ok) setJobs(await jobsRes.json());
    if (evalRes.ok) {
      const list: Evaluation[] = await evalRes.json();
      setEvaluations(list);
      if (list[0] && !selectedEvaluationId) setSelectedEvaluationId(list[0].id);
    }
  }, [id, selectedEvaluationId]);

  useEffect(() => {
    void Promise.resolve().then(() => load().catch((err) => setError(err instanceof Error ? err.message : String(err))));
  }, [load]);

  const latest = evaluations[0];
  const selectedEvaluation = useMemo(
    () => evaluations.find((e) => e.id === selectedEvaluationId) ?? latest ?? null,
    [evaluations, latest, selectedEvaluationId]
  );

  async function saveMeta() {
    setError("");
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetRole, targetRoleNotes }),
    });
    if (!res.ok) setError((await res.json()).error ?? "保存失败");
    await load();
  }

  async function saveJson() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(draft);
    } catch {
      setError("JSON 格式错误");
      return;
    }
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume: parsed }),
    });
    if (!res.ok) setError((await res.json()).error ?? "保存失败");
    await load();
  }

  async function runEvaluate() {
    setBusy(true);
    setError("");
    setSteps([]);
    try {
      const res = await fetch(`/api/resumes/${id}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: jobId || undefined, customText: customTarget || undefined, allowNoTarget: true }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "评估失败");
      await readStepStream(res, setSteps);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function runOptimize() {
    setBusy(true);
    setError("");
    setSteps([]);
    setDiffs([]);
    try {
      const res = await fetch(`/api/resumes/${id}/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, customGoal, evaluationId: selectedEvaluation?.id }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "优化失败");
      const result = await readStepStream<{ batchId: string; records: DiffRecord[] }>(res, setSteps);
      setDiffs(result.records ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function patchRecord(recordId: string, accept: boolean) {
    const res = await fetch(`/api/optimization-records/${recordId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    if (!res.ok) setError((await res.json()).error ?? "操作失败");
    await load();
    setDiffs((prev) => prev.map((d) => (d.id === recordId ? { ...d, status: accept ? "ACCEPTED" : "REJECTED" } : d)));
  }

  async function undoRecord(recordId: string) {
    const res = await fetch(`/api/optimization-records/${recordId}/undo`, { method: "POST" });
    if (!res.ok) setError((await res.json()).error ?? "撤销失败");
    await load();
    setDiffs((prev) => prev.map((d) => (d.id === recordId ? { ...d, status: "REVERTED" } : d)));
  }

  async function runGap() {
    setBusy(true);
    setError("");
    setSteps([]);
    setGapResult(null);
    try {
      const res = await fetch(`/api/resumes/${id}/gap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluationId: selectedEvaluation?.id }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "补项目失败");
      const result = await readStepStream(res, setSteps);
      setGapResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return <div className="ui-card ui-card-padding text-sm text-[var(--app-muted)]">加载中</div>;
  }

  return (
    <div className="page-shell-wide">
      <header className="page-header">
        <div className="ui-toolbar">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h1 className="page-title-sm">{data.title}</h1>
              <span className={`ui-badge ${data.kind === "BASE" ? "ui-badge-base" : "ui-badge-tailored"}`}>
                {data.kind === "BASE" ? "基础简历" : "定向简历"}
              </span>
            </div>
            <p className="text-sm leading-6 text-[var(--app-muted)]">以目标岗位为上下文进行评估、diff 优化与补项目建议。</p>
          </div>
        </div>
      </header>

      {error && <div className="ui-alert ui-alert-danger mb-4">{error}</div>}
      <StepTimeline steps={steps} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <main className="space-y-4">
          <section className="ui-card ui-card-padding space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-[-0.01em]">简历内容</h2>
              <div className="ui-toolbar ui-toolbar-end">
                <button type="button" onClick={() => setViewMode("structured")} className="ui-button ui-button-ghost">结构化预览</button>
                <button type="button" onClick={() => setViewMode("json")} className="ui-button ui-button-ghost">纯 JSON</button>
              </div>
            </div>
            {viewMode === "structured" ? (
              <StructuredPreview resume={data.resume} />
            ) : (
              <div className="space-y-3">
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="ui-textarea h-[36rem] font-mono text-xs" spellCheck={false} />
                <button type="button" onClick={saveJson} className="ui-button ui-button-primary">保存 JSON</button>
              </div>
            )}
          </section>

          {selectedEvaluation && (
            <section className="ui-card ui-card-padding space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold tracking-[-0.01em]">最新评估</h2>
                <div className={`text-3xl font-bold ${scoreColor(selectedEvaluation.totalScore)}`}>{selectedEvaluation.totalScore}</div>
              </div>
              <p className="text-sm leading-7 text-[var(--app-muted)]">{selectedEvaluation.summary}</p>
              <div className="space-y-3">
                {selectedEvaluation.result.dimensions.map((d) => (
                  <div key={d.key} className="rounded-xl border border-[var(--app-border)] p-3">
                    <div className="mb-1 flex items-center justify-between gap-3 text-sm font-semibold">
                      <span>{d.name}</span><span className={scoreColor(d.score)}>{d.score}</span>
                    </div>
                    {d.issues.length > 0 && <p className="text-xs leading-6 text-[var(--app-muted)]">问题：{d.issues.join("；")}</p>}
                  </div>
                ))}
              </div>
              {selectedEvaluation.result.priorityIssues.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-[var(--app-muted)]">优先问题</h3>
                  <ul className="space-y-1 text-xs leading-6 text-[var(--app-muted)]">
                    {selectedEvaluation.result.priorityIssues.map((i) => <li key={i.id}>[{i.severity}] {i.problem} → {i.recommendation}</li>)}
                  </ul>
                </div>
              )}
            </section>
          )}

          {diffs.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--app-muted)]">优化 Diff</h2>
              {diffs.map((d) => (
                <div key={d.id} className="ui-card ui-card-padding space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm font-semibold">{d.path}</div>
                    <span className="ui-badge ui-badge-muted">{d.status}</span>
                  </div>
                  {d.blockedReason ? <div className="ui-alert ui-alert-warning">已拦截：{d.blockedReason}</div> : <EntryDiffView before={d.before} after={d.after} />}
                  <p className="text-xs leading-6 text-[var(--app-muted)]">原因：{d.reason}</p>
                  {d.status === "PENDING" && !d.blockedReason && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => patchRecord(d.id, true)} className="ui-button ui-button-primary">同意</button>
                      <button type="button" onClick={() => patchRecord(d.id, false)} className="ui-button ui-button-secondary">拒绝</button>
                    </div>
                  )}
                  {d.status === "ACCEPTED" && <button type="button" onClick={() => undoRecord(d.id)} className="ui-button ui-button-secondary">撤销</button>}
                </div>
              ))}
            </section>
          )}

          {gapResult != null && (
            <section className="ui-card ui-card-padding">
              <div className="ui-alert ui-alert-warning mb-3">以下为努力方向建议，并非简历内容，请勿直接写入简历。</div>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--app-surface-muted)] p-3 font-mono text-xs leading-6 text-[var(--app-muted)]">
                {JSON.stringify(gapResult, null, 2)}
              </pre>
            </section>
          )}
        </main>

        <aside className="space-y-4">
          <section className="ui-card ui-card-padding space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">目标岗位</h2>
            <label className="ui-field">目标岗位<input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="ui-input" /></label>
            <label className="ui-field">补充说明<textarea value={targetRoleNotes} onChange={(e) => setTargetRoleNotes(e.target.value)} className="ui-textarea h-24" /></label>
            <button type="button" onClick={saveMeta} className="ui-button ui-button-secondary">保存目标岗位</button>
          </section>

          <section className="ui-card ui-card-padding space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">评估</h2>
            <label className="ui-field">目标 JD（可选）<select value={jobId} onChange={(e) => setJobId(e.target.value)} className="ui-input"><option value="">不选择 JD</option>{jobs.map((j) => <option key={j.id} value={j.id}>{[j.company, j.title].filter(Boolean).join(" · ") || "未命名 JD"}</option>)}</select></label>
            <label className="ui-field">自定义目标（可选）<textarea value={customTarget} onChange={(e) => setCustomTarget(e.target.value)} className="ui-textarea h-24" /></label>
            <button type="button" onClick={runEvaluate} disabled={busy} className="ui-button ui-button-primary">{busy ? "处理中" : "评估"}</button>
          </section>

          <section className="ui-card ui-card-padding space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">AI 优化</h2>
            <label className="ui-field">基于评估<select value={selectedEvaluationId} onChange={(e) => setSelectedEvaluationId(e.target.value)} className="ui-input">{evaluations.map((e) => <option key={e.id} value={e.id}>{new Date(e.createdAt).toLocaleString("zh-CN")} · {e.totalScore}分</option>)}</select></label>
            <label className="ui-field">范围<input value={scope} onChange={(e) => setScope(e.target.value)} className="ui-input" placeholder="whole / section:work / entry:work[0]" /></label>
            <label className="ui-field">额外优化目标<textarea value={customGoal} onChange={(e) => setCustomGoal(e.target.value)} className="ui-textarea h-24" /></label>
            <button type="button" onClick={runOptimize} disabled={busy} className="ui-button ui-button-primary">生成 diff</button>
          </section>

          <section className="ui-card ui-card-padding space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">根据差距补项目</h2>
            <p className="text-xs leading-6 text-[var(--app-muted)]">默认只生成努力方向建议，不会写入简历。</p>
            <button type="button" onClick={runGap} disabled={busy || !selectedEvaluation} className="ui-button ui-button-secondary">生成项目建议</button>
          </section>
        </aside>
      </div>
    </div>
  );
}
