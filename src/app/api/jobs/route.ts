import { prisma } from "@/lib/db";
import { badRequest, errorMessage, jsonResponse, notFound } from "@/lib/api/response";
import { stepStreamResponse, piEventSteps } from "@/lib/api/stepStream";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { jdKeywordsSchema, JD_EXTRACT_SYSTEM, jdExtractPrompt } from "@/lib/prompts/tailor";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_JD_CHARS = 8000;

// POST：调用 Pi Agent 抽取 JD 关键词并落库。
// 以 NDJSON 步骤流返回，驱动前端执行浮窗实时展示解析步骤与模型明细输出。
export async function POST(req: Request) {
  const { rawText } = await req.json();

  return stepStreamResponse(async (send) => {
    if (!rawText?.trim()) {
      send({ type: "error", message: "请粘贴 JD 文本" });
      return;
    }

    const truncated = rawText.length > MAX_JD_CHARS;
    const text = rawText.slice(0, MAX_JD_CHARS);

    try {
      send({ type: "step", key: "extract", label: "调用模型解析 JD 关键词", status: "active" });
      const { data: keywords, piSessionId, piSessionFile } = await runPiSubmitTask({
        taskName: "JD 关键词解析",
        submitToolName: "submit_jd_keywords",
        schema: jdKeywordsSchema,
        system: JD_EXTRACT_SYSTEM,
        prompt: jdExtractPrompt(text),
        onProgress: piEventSteps(send),
      });
      send({ type: "step", key: "extract", label: "关键词解析完成", status: "done" });

      send({ type: "step", key: "save", label: "保存目标 JD", status: "active" });
      const job = await prisma.job.create({
        data: {
          title: keywords.role ?? null,
          company: keywords.company ?? null,
          rawText: text,
          keywords: JSON.stringify({ ...keywords, _piSessionId: piSessionId, _piSessionFile: piSessionFile }),
        },
      });
      send({ type: "step", key: "save", label: "已保存目标 JD", status: "done" });

      send({ type: "result", data: { id: job.id, keywords, truncated } });
    } catch (err) {
      send({ type: "error", message: `JD 解析失败：${errorMessage(err)}` });
    }
  });
}

export async function GET() {
  const jobs = await prisma.job.findMany({ orderBy: { createdAt: "desc" } });
  return jsonResponse(
    jobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      keywords: j.keywords ? JSON.parse(j.keywords) : null,
      createdAt: j.createdAt,
    }))
  );
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return badRequest("缺少 id");
  const found = await prisma.job.findUnique({ where: { id } });
  if (!found) return notFound("目标 JD 不存在");
  await prisma.job.delete({ where: { id } });
  return jsonResponse({ ok: true });
}
