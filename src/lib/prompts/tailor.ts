import { z } from "zod";

// ---------- JD 关键词抽取 ----------

export const jdKeywordsSchema = z.object({
  role: z.string().optional(),
  company: z.string().optional(),
  seniority: z.string().optional(), // 初级/高级/资深/专家
  roleType: z.string().optional(), // 前端/全栈/后端/平台/AI 工程师…
  mustHave: z.array(z.string()), // 必备技能与信号
  niceToHave: z.array(z.string()), // 加分项
  keywords: z.array(z.string()), // ATS 关键词全集
});

export type JdKeywords = z.infer<typeof jdKeywordsSchema>;

// JD 结构化关键词拍平为关键词全集（用于 ATS 覆盖率匹配）
export function flattenJdKeywords(jd: JdKeywords): string[] {
  return [...jd.mustHave, ...jd.niceToHave, ...jd.keywords];
}

export const JD_EXTRACT_SYSTEM = `
你是 JD（职位描述）分析引擎。从 JD 文本中抽取结构化信息：
- role：职位名称；company：公司名（如有）；seniority：级别要求；roleType：岗位类型
- mustHave：硬性要求的技能/经验信号（逐条拆分，保留原文用词）
- niceToHave：加分项
- keywords：用于 ATS 匹配的关键词全集（技术名词、方法论、工具，保留原文大小写；中英文都要）
只输出 JSON。
`.trim();

export function jdExtractPrompt(rawText: string): string {
  return `请分析以下 JD：\n\n${rawText}`;
}
