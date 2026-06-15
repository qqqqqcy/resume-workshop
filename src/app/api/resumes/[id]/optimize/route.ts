import { prisma } from "@/lib/db";
import { badRequest, errorMessage, notFound } from "@/lib/api/response";
import { stepStreamResponse, piEventSteps } from "@/lib/api/stepStream";
import { getResumeWithContent } from "@/lib/resume/store";
import { getAtPath } from "@/lib/resume/path";
import { expandScope, schemaForPath } from "@/lib/resume/scope";
import { hashValue } from "@/lib/resume/hash";
import { gateDiffs, type TailorDiff } from "@/lib/tailor/gate";
import { evaluationResultSchema, type TargetSnapshot } from "@/lib/evaluation/schema";
import { optimizationDiffSchema } from "@/lib/optimization/schema";
import { optimizationPrompt, OPTIMIZATION_SYSTEM } from "@/lib/prompts/optimization";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { normalizeOptionalItems, optionalItemsToText } from "@/lib/optional-items";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function pushIfChanged(items: TailorDiff[], path: string, before: unknown, after: unknown, reason: string) {
  if (JSON.stringify(before) !== JSON.stringify(after)) items.push({ path, kind: "replace", after, reason });
}

function splitEntryDiff(resume: unknown, diff: TailorDiff): TailorDiff[] {
  const match = /^(work|projects|skills)\[(\d+)\]$/.exec(diff.path);
  if (!match || !isRecord(diff.after)) return [diff];
  const before = getAtPath(resume, diff.path);
  if (!isRecord(before)) return [diff];
  const section = match[1];
  const index = Number(match[2]);
  const base = `${section}[${index}]`;
  const next: TailorDiff[] = [];

  if (section === "work") {
    pushIfChanged(next, `${base}.summary`, before.summary, diff.after.summary, diff.reason);
  } else if (section === "projects") {
    pushIfChanged(next, `${base}.description`, before.description, diff.after.description, diff.reason);
    if (isStringArray(before.keywords) && isStringArray(diff.after.keywords)) {
      pushIfChanged(next, `${base}.keywords`, before.keywords, diff.after.keywords, diff.reason);
    }
  } else {
    pushIfChanged(next, `${base}.name`, before.name, diff.after.name, diff.reason);
    pushIfChanged(next, `${base}.level`, before.level, diff.after.level, diff.reason);
    if (isStringArray(before.keywords) && isStringArray(diff.after.keywords)) {
      pushIfChanged(next, `${base}.keywords`, before.keywords, diff.after.keywords, diff.reason);
    }
  }

  if (isStringArray(before.highlights) && isStringArray(diff.after.highlights)) {
    const len = Math.min(before.highlights.length, diff.after.highlights.length);
    for (let i = 0; i < len; i++) pushIfChanged(next, `${base}.highlights[${i}]`, before.highlights[i], diff.after.highlights[i], diff.reason);
  }

  return next.length > 0 ? next : [diff];
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const scope = "whole";
  const customGoals = normalizeOptionalItems(body.customGoals ?? body.customGoal);
  const customGoal = optionalItemsToText(customGoals);
  if (!body.evaluationId && customGoals.length === 0) return badRequest("请选择一条评估，或至少填写一条基于内容的优化目标");

  const found = await getResumeWithContent(id);
  if (!found) return notFound("简历不存在");
  const paths = expandScope(found.resume, scope).filter((p) => getAtPath(found.resume, p) !== undefined);
  if (paths.length === 0) return badRequest("优化范围没有可改写的条目");

  let evaluation = null as Awaited<ReturnType<typeof prisma.evaluation.findUnique>> | null;
  let target: TargetSnapshot | null = null;
  let evaluationResult = null;
  if (body.evaluationId) {
    evaluation = await prisma.evaluation.findUnique({ where: { id: String(body.evaluationId) } });
    if (!evaluation || evaluation.resumeId !== id) return badRequest("评估不存在或不属于当前简历");
    target = JSON.parse(evaluation.targetSnapshot);
    const parsed = evaluationResultSchema.safeParse(JSON.parse(evaluation.result));
    evaluationResult = parsed.success ? parsed.data : null;
  } else if (found.row.targetRole) {
    target = { mode: "DEFAULT_ROLE", targetRole: found.row.targetRole };
  }

  return stepStreamResponse(async (send) => {
    try {
      const onProgress = piEventSteps(send);
      send({ type: "step", key: "agent", label: "启动 Pi 优化会话", status: "active" });
      const { data, piSessionId, piSessionFile } = await runPiSubmitTask({
        taskName: `优化：${found.row.title}`,
        submitToolName: "submit_diffs",
        schema: optimizationDiffSchema,
        system: OPTIMIZATION_SYSTEM,
        prompt: optimizationPrompt({ resume: found.resume, target, evaluation: evaluationResult, scope, paths, customGoal, customGoals }),
        onProgress,
      });

      send({ type: "step", key: "gate", label: "运行真实性闸门", status: "active" });
      const allowed = new Set(paths);
      const candidateDiffs = data.diffs
        .map((d) => ({ path: d.path, kind: "replace" as const, after: d.after, reason: d.reason }))
        .flatMap((d) => splitEntryDiff(found.resume, d))
        .filter((d) => allowed.has(d.path));
      const gated = gateDiffs(found.resume, candidateDiffs as TailorDiff[]);
      send({ type: "step", key: "gate", label: "真实性闸门完成", status: "done" });

      send({ type: "step", key: "save", label: "保存 diff 审计记录", status: "active" });
      const batch = await prisma.optimizationBatch.create({
        data: {
          resumeId: id,
          evaluationId: evaluation?.id ?? null,
          scope,
          customGoal: customGoals.length > 0 ? JSON.stringify(customGoals) : null,
          targetSnapshot: target ? JSON.stringify({ target, customGoal, customGoals }) : null,
          resumeSnapshotHash: hashValue(found.resume),
          piSessionId,
          piSessionFile,
        },
      });

      const records = [];
      for (const diff of gated) {
        const pathSchema = schemaForPath(diff.path);
        const parsed = diff.rejected ? { success: true as const, data: diff.after } : pathSchema.safeParse(diff.after);
        const blockedReason = diff.rejected || (!parsed.success ? "改写结果结构与路径类型不匹配" : null);
        const before = diff.before;
        const afterPayload = { rewritten: diff.after, rationale: diff.reason };
        const record = await prisma.optimizationRecord.create({
          data: {
            batchId: batch.id,
            resumeId: id,
            entryPath: diff.path,
            intent: [target ? JSON.stringify(target) : "", customGoal, scope].filter(Boolean).join("\n"),
            before: JSON.stringify(before),
            after: JSON.stringify(afterPayload),
            beforeHash: hashValue(before),
            afterHash: hashValue(diff.after),
            status: blockedReason ? "BLOCKED" : "PENDING",
            blockedReason,
          },
        });
        records.push({
          id: record.id,
          path: diff.path,
          before,
          after: diff.after,
          reason: diff.reason,
          status: record.status,
          blockedReason,
        });
      }
      send({ type: "step", key: "save", label: "diff 已保存", status: "done" });
      send({ type: "result", data: { batchId: batch.id, records } });
    } catch (err) {
      send({ type: "error", message: `优化失败：${errorMessage(err)}` });
    }
  });
}
