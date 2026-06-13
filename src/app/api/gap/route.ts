import { prisma } from "@/lib/db";
import { jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

// 顶级 gap API 已下线；新流程使用 POST /api/resumes/[id]/gap。
export async function POST() {
  return jsonResponse({ error: "差距分析已并入简历详情页，请使用 /api/resumes/[id]/gap" }, { status: 410 });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const resumeId = searchParams.get("resumeId");
  const analyses = await prisma.gapAnalysis.findMany({
    where: resumeId ? { resumeId } : {},
    orderBy: { createdAt: "desc" },
    include: { job: true },
  });
  return jsonResponse(
    analyses.map((a) => ({
      id: a.id,
      resumeId: a.resumeId,
      jobLabel: a.job ? [a.job.company, a.job.title].filter(Boolean).join(" · ") : null,
      mode: a.mode,
      result: JSON.parse(a.result),
      createdAt: a.createdAt,
    }))
  );
}
