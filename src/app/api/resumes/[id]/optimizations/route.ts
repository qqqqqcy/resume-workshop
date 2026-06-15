import { prisma } from "@/lib/db";
import { jsonResponse, notFound } from "@/lib/api/response";
import { getResumeWithContent } from "@/lib/resume/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await getResumeWithContent(id);
  if (!found) return notFound("简历不存在");

  const batches = await prisma.optimizationBatch.findMany({
    where: { resumeId: id },
    orderBy: { createdAt: "desc" },
    include: { records: { orderBy: { createdAt: "asc" } } },
  });

  const mapped = batches.map((batch) => ({
    batchId: batch.id,
    status: batch.status,
    createdAt: batch.createdAt,
    evaluationId: batch.evaluationId,
    customGoals: batch.customGoal ? JSON.parse(batch.customGoal) : [],
    records: batch.records.map((record) => {
      const afterPayload = JSON.parse(record.after) as { rewritten?: unknown; rationale?: string; reason?: string };
      return {
        id: record.id,
        batchId: batch.id,
        path: record.entryPath,
        before: JSON.parse(record.before),
        after: Object.prototype.hasOwnProperty.call(afterPayload, "rewritten") ? afterPayload.rewritten : afterPayload,
        reason: afterPayload.rationale ?? afterPayload.reason ?? record.intent,
        status: record.status,
        blockedReason: record.blockedReason,
      };
    }),
  }));

  return jsonResponse({
    batches: mapped,
    batchId: mapped[0]?.batchId ?? null,
    status: mapped[0]?.status,
    createdAt: mapped[0]?.createdAt,
    records: mapped[0]?.records ?? [],
  });
}
