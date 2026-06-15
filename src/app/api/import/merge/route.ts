import { badRequest, errorMessage, jsonResponse } from "@/lib/api/response";
import { prisma } from "@/lib/db";
import { resumeSchema } from "@/lib/resume/schema";
import { createBaseResume } from "@/lib/resume/store";
import { parseOptionalItems } from "@/lib/optional-items";
import { mergeDocuments } from "@/lib/resume/merge";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  const body = await req.json();

  if (body.save) {
    const parsed = resumeSchema.safeParse(body.resume);
    if (!parsed.success) return badRequest("简历数据不合法");
    const created = await createBaseResume(body.title || "基础简历", parsed.data, {
      targetRole: body.targetRole,
      targetRoleNotes: parseOptionalItems(body.targetRoleNotes),
    });
    if (Array.isArray(body.documentIds) && body.documentIds.length > 0) {
      await prisma.sourceDocument.updateMany({ where: { id: { in: body.documentIds } }, data: { resumeId: created.id } });
    }
    return jsonResponse({ id: created.id });
  }

  const documentIds: string[] = body.documentIds ?? [];
  const docs = await prisma.sourceDocument.findMany({ where: { id: { in: documentIds }, extractedJson: { not: null } } });
  if (docs.length === 0) return badRequest("没有可合并的抽取结果");

  try {
    const merged = await mergeDocuments(docs.map((d) => ({ filename: d.filename, json: d.extractedJson! })));
    return jsonResponse({ resume: merged.resume, conflicts: merged.conflicts });
  } catch (err) {
    return jsonResponse({ error: `合并失败：${errorMessage(err)}` }, { status: 502 });
  }
}
