import { prisma } from "@/lib/db";
import { badRequest, errorMessage, notFound } from "@/lib/api/response";
import { stepStreamResponse, piEventSteps } from "@/lib/api/stepStream";
import { getResumeWithContent } from "@/lib/resume/store";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { gapPrompt, gapResultSchema, GAP_SYSTEM } from "@/lib/prompts/gap";
import { jdKeywordsSchema, type JdKeywords } from "@/lib/prompts/tailor";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const found = await getResumeWithContent(id);
  if (!found) return notFound("简历不存在");

  let evaluation = null as Awaited<ReturnType<typeof prisma.evaluation.findUnique>> | null;
  if (body.evaluationId) {
    evaluation = await prisma.evaluation.findUnique({ where: { id: String(body.evaluationId) } });
    if (!evaluation || evaluation.resumeId !== id) return badRequest("评估不存在或不属于当前简历");
  }

  let jd: JdKeywords | undefined;
  let jdRawText: string | undefined;
  let jobId: string | null = null;
  if (evaluation?.jobId) {
    const job = await prisma.job.findUnique({ where: { id: evaluation.jobId } });
    if (job?.keywords) {
      const parsed = jdKeywordsSchema.safeParse(JSON.parse(job.keywords));
      if (parsed.success) jd = parsed.data;
      jdRawText = job.rawText;
      jobId = job.id;
    }
  }

  const targetSnapshot = evaluation ? JSON.parse(evaluation.targetSnapshot) : { mode: "DEFAULT_ROLE", targetRole: found.row.targetRole };
  const targetRole = targetSnapshot.targetRole ?? targetSnapshot.customText ?? found.row.targetRole ?? undefined;

  return stepStreamResponse(async (send) => {
    try {
      const onProgress = piEventSteps(send);
      send({ type: "step", key: "agent", label: "启动 Pi 补项目会话", status: "active" });
      const { data, piSessionId, piSessionFile } = await runPiSubmitTask({
        taskName: `补项目：${found.row.title}`,
        submitToolName: "submit_gap",
        schema: gapResultSchema,
        system: GAP_SYSTEM,
        prompt: gapPrompt({ resume: found.resume, jd, jdRawText, targetRole }),
        onProgress,
      });
      send({ type: "step", key: "save", label: "保存项目建议", status: "active" });
      const saved = await prisma.gapAnalysis.create({
        data: {
          resumeId: id,
          evaluationId: evaluation?.id ?? null,
          jobId,
          mode: "PROJECT_SUGGESTION",
          targetSnapshot: JSON.stringify(targetSnapshot),
          result: JSON.stringify(data),
          piSessionId,
          piSessionFile,
        },
      });
      send({ type: "step", key: "save", label: "项目建议已保存", status: "done" });
      send({ type: "result", data: { id: saved.id, ...data } });
    } catch (err) {
      send({ type: "error", message: `补项目失败：${errorMessage(err)}` });
    }
  });
}
