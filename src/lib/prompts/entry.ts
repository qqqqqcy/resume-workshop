import { z } from "zod";
import type { JsonResume } from "@/lib/resume/schema";
import { workItemSchema, projectItemSchema } from "@/lib/resume/schema";
import { TRUTHFULNESS_RULES } from "./shared";

// 单条优化输出：重写后的条目 + 改写说明
export const entryRewriteSchema = z.object({
  rewritten: z.unknown(), // 运行时按 entryPath 类型二次校验
  rationale: z.string(),
});

export const ENTRY_SYSTEM = `
你是简历单条目优化专家。用户会给出简历中的一个条目（工作经历/项目经历/个人简介）和优化意图，你只重写这一个条目。

要求：
- rewritten 是该条目重写后的完整值，结构与原条目一致（工作经历输出完整 work 对象，简介输出字符串）。
- 严格围绕用户的优化意图：突出什么、弱化什么、量化什么。
- 用强动词开头（主导/设计/构建/落地），删除口水话。
- rationale 用中文简要说明改了什么、为什么（2-3 句）。

${TRUTHFULNESS_RULES}

只输出 JSON：{"rewritten": ..., "rationale": "..."}
`.trim();

export function entryPrompt(opts: {
  entryPath: string;
  entry: unknown;
  intent: string;
  resume: JsonResume;
}): string {
  return `
【优化意图】
${opts.intent}

【待优化条目（路径：${opts.entryPath}）】
${JSON.stringify(opts.entry, null, 2)}

【完整简历（只读上下文，帮助你理解背景，禁止把其他条目的事实挪进当前条目）】
${JSON.stringify(opts.resume, null, 2)}
`.trim();
}

// 按路径选择校验 schema
export function schemaForPath(entryPath: string): z.ZodType<unknown> {
  if (entryPath.startsWith("work[")) return workItemSchema;
  if (entryPath.startsWith("projects[")) return projectItemSchema;
  if (entryPath === "basics.summary") return z.string();
  if (entryPath.startsWith("skills[")) return z.object({ name: z.string().optional(), level: z.string().optional(), keywords: z.array(z.string()).optional() });
  return z.unknown();
}
