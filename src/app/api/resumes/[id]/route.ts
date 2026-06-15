import { prisma } from "@/lib/db";
import { apiOk, badRequest, jsonResponse, notFound } from "@/lib/api/response";
import { resumeSchema } from "@/lib/resume/schema";
import { getResumeWithContent, updateResumeContent } from "@/lib/resume/store";
import { parseOptionalItems, serializeOptionalItems } from "@/lib/optional-items";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await getResumeWithContent(id);
  if (!found) return notFound("简历不存在");
  const children = await prisma.resume.findMany({
    where: { parentId: id },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, kind: true, targetRole: true, targetJobId: true, updatedAt: true },
  });
  return jsonResponse({
    id: found.row.id,
    kind: found.row.kind,
    title: found.row.title,
    parentId: found.row.parentId,
    targetRole: found.row.targetRole,
    targetRoleNotes: parseOptionalItems(found.row.targetRoleNotes),
    targetJobId: found.row.targetJobId,
    resume: found.resume,
    updatedAt: found.row.updatedAt,
    children,
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();

  const data: Record<string, string | null> = {};
  if (body.title !== undefined) data.title = String(body.title);
  if (body.targetRole !== undefined) data.targetRole = body.targetRole ? String(body.targetRole) : null;
  if (body.targetRoleNotes !== undefined) {
    data.targetRoleNotes = serializeOptionalItems(body.targetRoleNotes);
  }
  if (body.targetJobId !== undefined) data.targetJobId = body.targetJobId ? String(body.targetJobId) : null;
  if (Object.keys(data).length > 0) {
    await prisma.resume.update({ where: { id }, data });
  }

  if (body.resume !== undefined) {
    const parsed = resumeSchema.safeParse(body.resume);
    if (!parsed.success) return badRequest("简历数据不符合 JSON Resume schema");
    await updateResumeContent(id, parsed.data);
  }
  return apiOk();
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.resume.delete({ where: { id } });
  return apiOk();
}
