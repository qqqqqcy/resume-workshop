import { prisma } from "@/lib/db";
import { badRequest, jsonResponse } from "@/lib/api/response";
import { resumeSchema } from "@/lib/resume/schema";
import { createBaseResume, parseResumeContent } from "@/lib/resume/store";
import { parseOptionalItems } from "@/lib/optional-items";

export const dynamic = "force-dynamic";

export async function GET() {
  const resumes = await prisma.resume.findMany({
    orderBy: [{ kind: "asc" }, { createdAt: "desc" }],
    include: { children: { orderBy: { createdAt: "desc" } }, targetJob: true },
  });
  return jsonResponse(
    resumes
      .filter((r) => r.kind === "BASE")
      .map((r) => ({
        id: r.id,
        title: r.title,
        kind: r.kind,
        targetRole: r.targetRole,
        targetRoleNotes: parseOptionalItems(r.targetRoleNotes),
        targetJobId: r.targetJobId,
        targetJob: r.targetJob
          ? { id: r.targetJob.id, title: r.targetJob.title, company: r.targetJob.company }
          : null,
        updatedAt: r.updatedAt,
        children: r.children.map((c) => ({
          id: c.id,
          title: c.title,
          kind: c.kind,
          targetRole: c.targetRole,
          targetJobId: c.targetJobId,
          updatedAt: c.updatedAt,
          parentId: c.parentId,
        })),
      }))
  );
}

export async function POST(req: Request) {
  const body = await req.json();
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim() : "基础简历";
  const targetRole = typeof body.targetRole === "string" ? body.targetRole.trim() : "";
  const targetRoleNotes = parseOptionalItems(body.targetRoleNotes);

  let resume = body.resume;
  if (typeof body.content === "string") {
    try {
      resume = parseResumeContent(body.content);
    } catch {
      return badRequest("content 不是合法 JSON Resume");
    }
  }

  const parsed = resumeSchema.safeParse(resume);
  if (!parsed.success) return badRequest("resume 必须符合 JSON Resume schema");

  const created = await createBaseResume(title, parsed.data, { targetRole, targetRoleNotes });
  return jsonResponse({ id: created.id });
}
