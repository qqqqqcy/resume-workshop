import { z } from "zod";
import type { JsonResume } from "@/lib/resume/schema";
import { TRUTHFULNESS_RULES } from "./shared";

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

// ---------- 定向改写（diff 数组） ----------

export const tailorDiffSchema = z.object({
  diffs: z.array(
    z.object({
      path: z.string(), // 例如 "basics.summary" | "work[0]" | "projects[2]"
      kind: z.enum(["replace", "reorder"]),
      after: z.unknown(), // 改写后的该路径完整值
      reason: z.string(), // 中文说明为什么这样改、对应 JD 哪个要求
    })
  ),
  coverageNotes: z.string().optional(), // 无法注入的关键词及原因
});

export const TAILOR_SYSTEM = `
你是资深简历优化专家，针对目标 JD 定向优化简历。方法论（依次执行）：
1. 目标角色定位：从 JD 提炼角色类型、级别、最看重的能力信号。
2. 必备信号清单：列出 JD 的硬性技能、架构/系统设计要求、协作要求。
3. 差距扫描：对照简历找出——用词不一致（同义但没用 JD 的词）、强经历被埋没、弱表述需要成果导向化。
4. 重写优先级：basics.summary → 最匹配的 2-4 段工作经历 → 旗舰项目 → 关键词覆盖 → 精简无关内容。
5. 诚实护栏：只能强化原文已支撑的事实。

输出要求：
- 以 diff 数组输出，每个 diff 的 after 是该 path 的完整新值（work[i] 输出整个工作经历对象）。
- path 只允许指向已存在的位置：basics.summary、work[i]、projects[i]、skills[i]。禁止新增数组元素。
- reorder 类 diff 的 after 是重排后的完整数组（如 projects），用于把最相关的条目提前。
- 每个 diff 的 reason 说明对应 JD 的哪条要求。
- 改动要克制：只改有明确收益的条目，不要为改而改。
- 无法通过改写覆盖的 JD 关键词（简历确实没有相关经验），写进 coverageNotes，不要硬塞。

${TRUTHFULNESS_RULES}

只输出 JSON。
`.trim();

export function tailorPrompt(resume: JsonResume, jd: JdKeywords, jdRawText: string): string {
  return `
【目标 JD 结构化信息】
${JSON.stringify(jd, null, 2)}

【目标 JD 原文（截断）】
${jdRawText.slice(0, 8000)}

【当前简历（JSON Resume）】
${JSON.stringify(resume, null, 2)}
`.trim();
}
