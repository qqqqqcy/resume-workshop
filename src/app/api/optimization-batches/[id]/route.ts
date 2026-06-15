import { prisma } from "@/lib/db";
import { apiOk, notFound } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await prisma.optimizationBatch.findUnique({ where: { id }, select: { id: true } });
  if (!row) return notFound("Diff 记录不存在");
  await prisma.optimizationBatch.delete({ where: { id } });
  return apiOk();
}
