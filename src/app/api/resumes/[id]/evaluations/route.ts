import { prisma } from "@/lib/db";
import { jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await prisma.evaluation.findMany({
    where: { resumeId: id },
    orderBy: { createdAt: "desc" },
    include: { job: true },
  });
  return jsonResponse(
    rows.map((r) => ({
      id: r.id,
      resumeId: r.resumeId,
      jobId: r.jobId,
      jobLabel: r.job ? [r.job.company, r.job.title].filter(Boolean).join(" · ") : null,
      targetMode: r.targetMode,
      totalScore: r.totalScore,
      summary: r.summary,
      result: JSON.parse(r.result),
      createdAt: r.createdAt,
    }))
  );
}
