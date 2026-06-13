import { z } from "zod";
import { badRequest, errorMessage, jsonResponse } from "@/lib/api/response";
import { prisma } from "@/lib/db";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { resumeSchema } from "@/lib/resume/schema";
import { MERGE_SYSTEM, mergePrompt } from "@/lib/prompts/merge";
import { createBaseResume } from "@/lib/resume/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const mergeResultSchema = z.object({
  resume: resumeSchema,
  conflicts: z
    .array(
      z.object({
        field: z.string(),
        candidates: z.array(z.string()),
        chosen: z.string(),
        reason: z.string(),
      })
    )
    .optional(),
});

export async function POST(req: Request) {
  const body = await req.json();

  if (body.save) {
    const parsed = resumeSchema.safeParse(body.resume);
    if (!parsed.success) return badRequest("简历数据不合法");
    const created = await createBaseResume(body.title || "基础简历", parsed.data, {
      targetRole: body.targetRole,
      targetRoleNotes: body.targetRoleNotes,
    });
    if (Array.isArray(body.documentIds) && body.documentIds.length > 0) {
      await prisma.sourceDocument.updateMany({ where: { id: { in: body.documentIds } }, data: { resumeId: created.id } });
    }
    return jsonResponse({ id: created.id });
  }

  const documentIds: string[] = body.documentIds ?? [];
  const docs = await prisma.sourceDocument.findMany({ where: { id: { in: documentIds }, extractedJson: { not: null } } });
  if (docs.length === 0) return badRequest("没有可合并的抽取结果");

  if (docs.length === 1) {
    const resume = resumeSchema.parse(JSON.parse(docs[0].extractedJson!));
    return jsonResponse({ resume, conflicts: [] });
  }

  try {
    const { data: merged } = await runPiSubmitTask({
      taskName: "合并简历材料",
      submitToolName: "submit_resume_merge",
      schema: mergeResultSchema,
      system: MERGE_SYSTEM,
      prompt: mergePrompt(docs.map((d) => ({ filename: d.filename, json: d.extractedJson! }))),
    });
    return jsonResponse({ resume: merged.resume, conflicts: merged.conflicts ?? [] });
  } catch (err) {
    return jsonResponse({ error: `合并失败：${errorMessage(err)}` }, { status: 502 });
  }
}
