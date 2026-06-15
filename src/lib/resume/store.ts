import { prisma } from "@/lib/db";
import { resumeSchema, type JsonResume } from "@/lib/resume/schema";
import { serializeOptionalItems } from "@/lib/optional-items";

// String JSON 列 ↔ 类型对象的数据访问层。
// 所有简历 content 的读写必须经过这里，保证落库内容始终是合法 JSON Resume。

export function parseResumeContent(content: string): JsonResume {
  const parsed = resumeSchema.safeParse(JSON.parse(content));
  if (!parsed.success) {
    throw new Error(`简历内容不符合 JSON Resume schema: ${parsed.error.message}`);
  }
  return parsed.data;
}

export function serializeResumeContent(resume: JsonResume): string {
  const parsed = resumeSchema.safeParse(resume);
  if (!parsed.success) {
    throw new Error(`写入的简历不符合 JSON Resume schema: ${parsed.error.message}`);
  }
  return JSON.stringify(parsed.data, null, 2);
}

export async function getFirstBaseResume() {
  return prisma.resume.findFirst({ where: { kind: "BASE" }, orderBy: { createdAt: "asc" } });
}

// 兼容旧调用名：现在返回第一份 BASE，不再表示全局唯一。
export const getBaseResume = getFirstBaseResume;

export async function createBaseResume(
  title: string,
  resume: JsonResume,
  opts: { targetRole?: string; targetRoleNotes?: unknown; targetJobId?: string | null } = {}
) {
  return prisma.resume.create({
    data: {
      kind: "BASE",
      title,
      content: serializeResumeContent(resume),
      targetRole: opts.targetRole || null,
      targetRoleNotes: serializeOptionalItems(opts.targetRoleNotes),
      targetJobId: opts.targetJobId ?? null,
    },
  });
}

export async function createTailoredResume(opts: {
  title: string;
  resume: JsonResume;
  parentId: string;
  targetRole?: string | null;
  targetJobId?: string | null;
}) {
  return prisma.resume.create({
    data: {
      kind: "TAILORED",
      title: opts.title,
      content: serializeResumeContent(opts.resume),
      parentId: opts.parentId,
      targetRole: opts.targetRole ?? null,
      targetJobId: opts.targetJobId ?? null,
    },
  });
}

export async function updateResumeContent(id: string, resume: JsonResume) {
  return prisma.resume.update({
    where: { id },
    data: { content: serializeResumeContent(resume) },
  });
}

export async function getResumeWithContent(id: string) {
  const row = await prisma.resume.findUnique({ where: { id } });
  if (!row) return null;
  return { row, resume: parseResumeContent(row.content) };
}
