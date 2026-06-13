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

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const scope = typeof body.scope === "string" ? body.scope : "whole";
  const customGoal = typeof body.customGoal === "string" ? body.customGoal.trim() : "";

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
        prompt: optimizationPrompt({ resume: found.resume, target, evaluation: evaluationResult, scope, paths, customGoal }),
        onProgress,
      });

      send({ type: "step", key: "gate", label: "运行真实性闸门", status: "active" });
      const candidateDiffs = data.diffs
        .filter((d) => paths.includes(d.path))
        .map((d) => ({ path: d.path, kind: "replace" as const, after: d.after, reason: d.reason }));
      const gated = gateDiffs(found.resume, candidateDiffs as TailorDiff[]);
      send({ type: "step", key: "gate", label: "真实性闸门完成", status: "done" });

      send({ type: "step", key: "save", label: "保存 diff 审计记录", status: "active" });
      const batch = await prisma.optimizationBatch.create({
        data: {
          resumeId: id,
          evaluationId: evaluation?.id ?? null,
          scope,
          customGoal: customGoal || null,
          targetSnapshot: target ? JSON.stringify({ target, customGoal }) : null,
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
