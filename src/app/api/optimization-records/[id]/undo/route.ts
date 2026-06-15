import { prisma } from "@/lib/db";
import { apiOk, badRequest, errorMessage, notFound } from "@/lib/api/response";
import { getResumeWithContent, updateResumeContent } from "@/lib/resume/store";
import { getAtPath, setAtPath } from "@/lib/resume/path";
import { hashValue } from "@/lib/resume/hash";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await prisma.optimizationRecord.findUnique({ where: { id } });
  if (!record) return notFound("优化记录不存在");
  if (record.status !== "ACCEPTED") return badRequest("只有已接受的记录可以撤销");

  const found = await getResumeWithContent(record.resumeId);
  if (!found) return notFound("简历不存在");
  const current = getAtPath(found.resume, record.entryPath);
  if (hashValue(current) !== record.afterHash) {
    return badRequest("该条内容已被后续修改，无法安全自动撤销");
  }

  try {
    const before = JSON.parse(record.before);
    const next = setAtPath(found.resume, record.entryPath, before);
    await updateResumeContent(record.resumeId, next);
    await prisma.optimizationRecord.update({
      where: { id },
      data: { status: "PENDING", appliedAt: null, revertedAt: new Date() },
    });
    return apiOk({ status: "PENDING" });
  } catch (err) {
    return badRequest(`撤销失败：${errorMessage(err)}`);
  }
}
