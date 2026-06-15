import { prisma } from "@/lib/db";
import { badRequest, errorMessage, notFound } from "@/lib/api/response";
import { stepStreamResponse, piEventSteps } from "@/lib/api/stepStream";
import { getResumeWithContent } from "@/lib/resume/store";
import { hashValue } from "@/lib/resume/hash";
import { computeDeterministicSignals } from "@/lib/scoring/deterministic";
import { keywordCoverage, resumeToSearchText } from "@/lib/matching/keywords";
import { jdKeywordsSchema, flattenJdKeywords } from "@/lib/prompts/tailor";
import { evaluationPrompt, EVALUATION_SYSTEM } from "@/lib/prompts/evaluation";
import {
  EVALUATION_RUBRIC_VERSION,
  evaluationResultSchema,
  normalizeEvaluationResult,
  type TargetSnapshot,
} from "@/lib/evaluation/schema";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { normalizeOptionalItems, optionalItemsToText } from "@/lib/optional-items";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const found = await getResumeWithContent(id);
  if (!found) return notFound("简历不存在");

  let target: TargetSnapshot;
  let jobId: string | null = null;
  let jdKeywords: string[] | undefined;
  const customItems = normalizeOptionalItems(body.customItems ?? body.customText);
  const customText = optionalItemsToText(customItems);

  if (body.jobId) {
    const job = await prisma.job.findUnique({ where: { id: String(body.jobId) } });
    if (!job) return notFound("目标 JD 不存在");
    jobId = job.id;
    const parsed = job.keywords ? jdKeywordsSchema.safeParse(JSON.parse(job.keywords)) : null;
    if (parsed?.success) jdKeywords = flattenJdKeywords(parsed.data);
    target = {
      mode: "JOB",
      targetRole: found.row.targetRole ?? undefined,
      job: {
        id: job.id,
        title: job.title,
        company: job.company,
        rawText: job.rawText,
        keywords: parsed?.success ? parsed.data : undefined,
      },
    };
  } else if (customItems.length > 0) {
    target = { mode: "CUSTOM", targetRole: found.row.targetRole ?? undefined, customText, customItems };
  } else if (found.row.targetRole) {
    target = { mode: "DEFAULT_ROLE", targetRole: found.row.targetRole };
  } else if (body.allowNoTarget) {
    target = { mode: "NONE" };
  } else {
    return badRequest("请先设置目标岗位，或选择目标 JD / 输入自定义目标");
  }

  return stepStreamResponse(async (send) => {
    try {
      const onProgress = piEventSteps(send);
      send({ type: "step", key: "signals", label: "计算确定性信号", status: "active" });
      const signals = computeDeterministicSignals(found.resume);
      const kw = jdKeywords ? keywordCoverage(jdKeywords, resumeToSearchText(found.resume)) : undefined;
      send({ type: "step", key: "signals", label: "确定性信号完成", status: "done" });

      send({ type: "step", key: "agent", label: "启动 Pi 评估会话", status: "active" });
      const { data, piSessionId, piSessionFile } = await runPiSubmitTask({
        taskName: `评估：${found.row.title}`,
        submitToolName: "submit_evaluation",
        schema: evaluationResultSchema,
        system: EVALUATION_SYSTEM,
        prompt: evaluationPrompt({ resume: found.resume, target, signals, keywordCoverage: kw }),
        onProgress,
      });

      const result = normalizeEvaluationResult(data);
      send({ type: "step", key: "save", label: "保存评估结果", status: "active" });
      const resumeSnapshot = JSON.stringify(found.resume);
      const evaluation = await prisma.evaluation.create({
        data: {
          resumeId: id,
          jobId,
          targetMode: target.mode,
          targetSnapshot: JSON.stringify(target),
          resumeSnapshot,
          resumeSnapshotHash: hashValue(found.resume),
          rubricVersion: EVALUATION_RUBRIC_VERSION,
          totalScore: result.totalScore,
          summary: result.summary,
          result: JSON.stringify(result),
          piSessionId,
          piSessionFile,
        },
      });
      send({ type: "step", key: "save", label: "评估已保存", status: "done" });
      send({ type: "result", data: { id: evaluation.id, ...result, createdAt: evaluation.createdAt.toISOString() } });
    } catch (err) {
      send({ type: "error", message: `评估失败：${errorMessage(err)}` });
    }
  });
}
