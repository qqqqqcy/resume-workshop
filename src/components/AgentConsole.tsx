"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readStepStream, upsertStep, type LogBlock, type Step } from "./StepTimeline";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

// 通用「模型执行浮窗」控制器：任何调用模型的流式请求都可以复用，
// 实时展示执行步骤与明细日志（模型思考/输出、工具入参出参），并在失败时显示完整原因。
export type AgentRun = {
  steps: Step[];
  logs: LogBlock[];
  busy: boolean;
  error: string;
  title: string;
  open: boolean;
  setOpen: (v: boolean) => void;
  // 执行一个返回 NDJSON 步骤流的请求，驱动浮窗；返回最终 result.data。
  run: <T>(title: string, request: () => Promise<Response>) => Promise<T>;
};

export function useAgentRun(): AgentRun {
  const [steps, setSteps] = useState<Step[]>([]);
  const [logs, setLogs] = useState<LogBlock[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);

  const run = useCallback(async <T,>(t: string, request: () => Promise<Response>): Promise<T> => {
    setTitle(t);
    setSteps([]);
    setLogs([]);
    setError("");
    setBusy(true);
    setOpen(true);
    try {
      const res = await request();
      if (!res.ok) {
        let msg = "请求失败";
        try {
          msg = (await res.json()).error ?? msg;
        } catch {
          /* 非 JSON 响应，保留默认文案 */
        }
        throw new Error(msg);
      }
      const data = await readStepStream<T>(res, setSteps, setLogs);
      setBusy(false);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      upsertStep(setSteps, "error", msg, "error");
      setBusy(false);
      throw err;
    }
  }, []);

  return { steps, logs, busy, error, title, open, setOpen, run };
}

function LogStatusIcon({ status }: { status: LogBlock["status"] }) {
  if (status === "active") {
    return <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--app-accent)]" />;
  }
  if (status === "done") return <span className="text-emerald-600">✓</span>;
  return <span className="text-red-600">✕</span>;
}

function logKindLabel(kind: LogBlock["kind"]) {
  if (kind === "thinking") return "思考";
  if (kind === "assistant") return "输出";
  if (kind === "tool") return "工具";
  if (kind === "error") return "错误";
  if (kind === "agent") return "会话";
  return "过程";
}

export function AgentConsole({ run }: { run: AgentRun }) {
  const [showLogs, setShowLogs] = useState(true);
  const logRef = useRef<HTMLDivElement>(null);

  // 过程区块增长时自动滚到底部，始终展示最新输出。
  useEffect(() => {
    if (showLogs && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [run.logs, showLogs]);

  if (!run.open) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 w-[min(92vw,460px)]">
      <Card className="max-h-[70vh] overflow-auto bg-[var(--app-surface-strong)] p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-[-0.01em]">
            {run.busy && (
              <span className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent text-[var(--app-muted)]" />
            )}
            <span className="truncate">{run.title || "模型执行"}</span>
          </div>
          <button
            type="button"
            aria-label="收起执行浮窗"
            onClick={() => run.setOpen(false)}
            className="shrink-0 rounded px-1 text-[var(--app-faint)] hover:text-[var(--app-text)]"
          >
            ×
          </button>
        </div>

        {run.steps.length > 0 && (
          <ol className="space-y-2">
            {run.steps.map((s) => (
              <li key={s.key} className="flex items-start gap-2 text-sm">
                <span aria-hidden className="mt-0.5 inline-flex w-4 shrink-0 justify-center">
                  {s.status === "active" ? (
                    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent text-[var(--app-muted)]" />
                  ) : s.status === "done" ? (
                    <span className="text-emerald-600">✓</span>
                  ) : (
                    <span className="text-red-600">✕</span>
                  )}
                </span>
                <span
                  className={
                    s.status === "error"
                      ? "break-words text-red-600"
                      : s.status === "done"
                      ? "break-words text-[var(--app-muted)]"
                      : "break-words"
                  }
                >
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        )}

        {run.logs.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowLogs((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-[var(--app-muted)] hover:text-[var(--app-text)]"
            >
              <span>过程区块</span>
              <span aria-hidden>{showLogs ? "收起 ▾" : "展开 ▸"}</span>
            </button>
            {showLogs && (
              <div ref={logRef} className="mt-2 max-h-72 space-y-2 overflow-auto pr-1">
                {run.logs.map((block) => (
                  <section
                    key={block.key}
                    className={
                      block.kind === "error"
                        ? "rounded-xl border border-red-200 bg-red-50/70 p-2.5"
                        : "rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]/65 p-2.5"
                    }
                  >
                    <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
                      <span aria-hidden className="inline-flex w-4 justify-center">
                        <LogStatusIcon status={block.status} />
                      </span>
                      <span className="rounded-full bg-amber-50/70 px-1.5 py-0.5 text-[10px] text-[var(--app-faint)]">
                        {logKindLabel(block.kind)}
                      </span>
                      <span className={block.kind === "error" ? "text-red-700" : "text-[var(--app-text)]"}>{block.title}</span>
                    </div>
                    {block.content ? (
                      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-5 text-[var(--app-muted)]">
                        {block.content}
                      </pre>
                    ) : (
                      <div className="text-[11px] text-[var(--app-faint)]">等待输出…</div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {run.error && (
          <Alert variant="destructive" className="mt-3">
            <div className="mb-1 text-xs font-semibold">失败原因</div>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs leading-5">{run.error}</pre>
          </Alert>
        )}

        {!run.busy && !run.error && run.steps.length > 0 && (
          <div className="mt-3 text-xs text-emerald-600">执行完成</div>
        )}
      </Card>
    </div>
  );
}
