import { prisma } from "@/lib/db";
import { jsonResponse, notFound } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.evaluation.findUnique({ where: { id }, include: { job: true } });
  if (!row) return notFound("评估不存在");
  return jsonResponse({
    id: row.id,
    resumeId: row.resumeId,
    jobId: row.jobId,
    jobLabel: row.job ? [row.job.company, row.job.title].filter(Boolean).join(" · ") : null,
    targetMode: row.targetMode,
    targetSnapshot: JSON.parse(row.targetSnapshot),
    resumeSnapshotHash: row.resumeSnapshotHash,
    totalScore: row.totalScore,
    summary: row.summary,
    result: JSON.parse(row.result),
    piSessionId: row.piSessionId,
    piSessionFile: row.piSessionFile,
    createdAt: row.createdAt,
  });
}
