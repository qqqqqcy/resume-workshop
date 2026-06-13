import { prisma } from "@/lib/db";
import { badRequest, errorMessage, jsonResponse, notFound } from "@/lib/api/response";
import { createTailoredResume, getResumeWithContent, updateResumeContent } from "@/lib/resume/store";
import { setAtPath } from "@/lib/resume/path";
import type { JsonResume } from "@/lib/resume/schema";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { mode = "in-place", recordIds } = await req.json().catch(() => ({}));
  const batch = await prisma.optimizationBatch.findUnique({
    where: { id },
    include: { records: true, resume: true, evaluation: true },
  });
  if (!batch) return notFound("优化批次不存在");
  const selected = batch.records.filter(
    (r) => r.status === "PENDING" && (!Array.isArray(recordIds) || recordIds.includes(r.id))
  );
  if (selected.length === 0) return badRequest("没有可应用的 diff");

  const found = await getResumeWithContent(batch.resumeId);
  if (!found) return notFound("简历不存在");

  let next: JsonResume = found.resume;
  try {
    for (const record of selected) {
      const { rewritten } = JSON.parse(record.after) as { rewritten: unknown };
      next = setAtPath(next, record.entryPath, rewritten);
    }
  } catch (err) {
    return badRequest(`应用 diff 失败：${errorMessage(err)}`);
  }

  if (mode === "saveAsNew") {
    const created = await createTailoredResume({
      title: `定向：${found.row.title}`,
      resume: next,
      parentId: found.row.kind === "BASE" ? found.row.id : found.row.parentId ?? found.row.id,
      targetRole: found.row.targetRole,
      targetJobId: found.row.targetJobId,
    });
    await prisma.optimizationRecord.updateMany({
      where: { id: { in: selected.map((r) => r.id) } },
      data: { status: "ACCEPTED", appliedAt: new Date() },
    });
    await prisma.optimizationBatch.update({ where: { id }, data: { status: "APPLIED" } });
    return jsonResponse({ id: created.id, mode: "saveAsNew" });
  }

  await updateResumeContent(batch.resumeId, next);
  await prisma.optimizationRecord.updateMany({
    where: { id: { in: selected.map((r) => r.id) } },
    data: { status: "ACCEPTED", appliedAt: new Date() },
  });
  await prisma.optimizationBatch.update({ where: { id }, data: { status: "APPLIED" } });
  return jsonResponse({ id: batch.resumeId, mode: "in-place" });
}
