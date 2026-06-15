import { prisma } from "@/lib/db";
import { apiOk, badRequest, errorMessage, notFound } from "@/lib/api/response";
import { getResumeWithContent, updateResumeContent } from "@/lib/resume/store";
import { getAtPath, setAtPath } from "@/lib/resume/path";
import { hashValue } from "@/lib/resume/hash";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { accept } = await req.json();
  const record = await prisma.optimizationRecord.findUnique({ where: { id } });
  if (!record) return notFound("优化记录不存在");
  if (!["PENDING", "REVERTED", "ACCEPTED"].includes(record.status)) return badRequest("该记录不可处理");

  if (!accept) {
    await prisma.optimizationRecord.update({ where: { id }, data: { status: "REJECTED", revertedAt: null } });
    const remaining = await prisma.optimizationRecord.count({ where: { batchId: record.batchId, status: "PENDING" } });
    await prisma.optimizationBatch.update({ where: { id: record.batchId }, data: { status: remaining > 0 ? "PARTIAL" : "REJECTED" } });
    return apiOk({ status: "REJECTED" });
  }

  const found = await getResumeWithContent(record.resumeId);
  if (!found) return notFound("简历不存在");
  const { rewritten } = JSON.parse(record.after) as { rewritten: unknown };
  try {
    const current = getAtPath(found.resume, record.entryPath);
    if (hashValue(current) === record.afterHash) {
      await prisma.optimizationRecord.update({
        where: { id },
        data: { status: "ACCEPTED", appliedAt: record.appliedAt ?? new Date(), revertedAt: null },
      });
      const remaining = await prisma.optimizationRecord.count({ where: { batchId: record.batchId, status: "PENDING" } });
      await prisma.optimizationBatch.update({ where: { id: record.batchId }, data: { status: remaining > 0 ? "PARTIAL" : "APPLIED" } });
      return apiOk({ status: "ACCEPTED", alreadyApplied: true });
    }
    const next = setAtPath(found.resume, record.entryPath, rewritten);
    await updateResumeContent(record.resumeId, next);
    await prisma.optimizationRecord.update({
      where: { id },
      data: { status: "ACCEPTED", appliedAt: new Date(), revertedAt: null },
    });
    const remaining = await prisma.optimizationRecord.count({ where: { batchId: record.batchId, status: "PENDING" } });
    await prisma.optimizationBatch.update({ where: { id: record.batchId }, data: { status: remaining > 0 ? "PARTIAL" : "APPLIED" } });
    return apiOk({ status: "ACCEPTED" });
  } catch (err) {
    return badRequest(`应用失败：${errorMessage(err)}`);
  }
}
