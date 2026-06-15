"use client";

import type { Dispatch, SetStateAction } from "react";
import { Card } from "@/components/ui/card";

export type StepStatus = "active" | "done" | "error";
export type Step = { key: string; label: string; status: StepStatus };
export type LogBlockKind = "agent" | "thinking" | "assistant" | "tool" | "system" | "error";
export type LogBlock = {
  key: string;
  title: string;
  kind: LogBlockKind;
  status: StepStatus;
  content: string;
};

type SetSteps = Dispatch<SetStateAction<Step[]>>;
type SetLogBlocks = Dispatch<SetStateAction<LogBlock[]>>;

// 按 key 新增或更新步骤；新 key 追加到末尾，已存在则就地更新状态/文案
export function upsertStep(setSteps: SetSteps, key: string, label: string, status: StepStatus) {
  setSteps((prev) => {
    const idx = prev.findIndex((s) => s.key === key);
    if (idx === -1) return [...prev, { key, label, status }];
    const next = [...prev];
    next[idx] = { key, label, status };
    return next;
  });
}

export function upsertLogBlock(
  setLogBlocks: SetLogBlocks,
  block: Omit<LogBlock, "content"> & { content?: string; append?: boolean }
) {
  setLogBlocks((prev) => {
    const idx = prev.findIndex((b) => b.key === block.key);
    if (idx === -1) {
      return [
        ...prev,
        {
          key: block.key,
          title: block.title,
          kind: block.kind,
          status: block.status,
          content: block.content ?? "",
        },
      ];
    }
    const next = [...prev];
    const old = next[idx];
    next[idx] = {
      ...old,
      title: block.title,
      kind: block.kind,
      status: block.status,
      content: block.append ? old.content + (block.content ?? "") : block.content ?? old.content,
    };
    return next;
  });
}

// 读取 NDJSON 步骤流，实时驱动时间线与过程区块。
// 兼容旧版 log.text 事件；新版 log 事件会按 key 增量更新为一个个过程区块。
// 返回最终 result.data，遇到 error 事件则抛出。
export async function readStepStream<T = unknown>(
  res: Response,
  setSteps: SetSteps,
  setLogBlocks?: SetLogBlocks
): Promise<T> {
  if (!res.body) throw new Error("无响应内容");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: T | undefined;
  let streamError = "";

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // 保留可能不完整的最后一行
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as
        | { type: "step"; key: string; label: string; status: "active" | "done" | "error" }
        | {
            type: "log";
            key?: string;
            title?: string;
            kind?: LogBlockKind;
            status?: "active" | "done" | "error";
            text: string;
            append?: boolean;
          }
        | { type: "result"; data: T }
        | { type: "error"; message: string };
      if (event.type === "step") {
        upsertStep(setSteps, event.key, event.label, event.status);
      } else if (event.type === "log") {
        upsertLogBlock(setLogBlocks ?? (() => undefined), {
          key: event.key ?? "legacy-log",
          title: event.title ?? "详细输出",
          kind: event.kind ?? "system",
          status: event.status ?? "active",
          content: event.text,
          append: event.append ?? true,
        });
      } else if (event.type === "result") {
        result = event.data;
      } else if (event.type === "error") {
        streamError = event.message;
        upsertStep(setSteps, "error", event.message, "error");
        upsertLogBlock(setLogBlocks ?? (() => undefined), {
          key: "error",
          title: "失败原因",
          kind: "error",
          status: "error",
          content: event.message,
        });
      }
    }
  }

  if (streamError) throw new Error(streamError);
  // 成功结束后，把仍在转圈的步骤（如自动修复/重试）收尾为完成
  setSteps((prev) => prev.map((s) => (s.status === "active" ? { ...s, status: "done" } : s)));
  setLogBlocks?.((prev) => prev.map((b) => (b.status === "active" ? { ...b, status: "done" } : b)));
  return result as T;
}

// 执行过程时间线（带 ⟳/✓/✕ 状态）
export function StepTimeline({ steps, title = "执行过程" }: { steps: Step[]; title?: string }) {
  if (steps.length === 0) return null;
  return (
    <Card className="mb-6 p-5">
      <h2 className="mb-3 text-sm font-semibold tracking-[-0.01em]">{title}</h2>
      <ol className="space-y-2">
        {steps.map((s) => (
          <li key={s.key} className="flex items-center gap-2 text-sm">
            <span aria-hidden className="inline-flex w-4 justify-center">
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
                  ? "text-red-600"
                  : s.status === "done"
                  ? "text-[var(--app-muted)]"
                  : ""
              }
            >
              {s.label}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
