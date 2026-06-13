import { prisma } from "@/lib/db";
import { badRequest, errorMessage, jsonResponse, notFound } from "@/lib/api/response";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { jdKeywordsSchema, JD_EXTRACT_SYSTEM, jdExtractPrompt } from "@/lib/prompts/tailor";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_JD_CHARS = 8000;

export async function POST(req: Request) {
  const { rawText } = await req.json();
  if (!rawText?.trim()) return badRequest("请粘贴 JD 文本");

  const truncated = rawText.length > MAX_JD_CHARS;
  const text = rawText.slice(0, MAX_JD_CHARS);

  try {
    const { data: keywords, piSessionId, piSessionFile } = await runPiSubmitTask({
      taskName: "JD 关键词解析",
      submitToolName: "submit_jd_keywords",
      schema: jdKeywordsSchema,
      system: JD_EXTRACT_SYSTEM,
      prompt: jdExtractPrompt(text),
    });

    const job = await prisma.job.create({
      data: {
        title: keywords.role ?? null,
        company: keywords.company ?? null,
        rawText: text,
        keywords: JSON.stringify({ ...keywords, _piSessionId: piSessionId, _piSessionFile: piSessionFile }),
      },
    });

    return jsonResponse({ id: job.id, keywords, truncated });
  } catch (err) {
    return jsonResponse({ error: `JD 解析失败：${errorMessage(err)}` }, { status: 502 });
  }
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
