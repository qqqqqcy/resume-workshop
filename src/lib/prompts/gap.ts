import { z } from "zod";
import type { JsonResume } from "@/lib/resume/schema";
import { looseString, looseStringArray } from "@/lib/prompts/coerce";
import type { JdKeywords } from "./tailor";

export const gapResultSchema = z.object({
  targetSummary: looseString, // 目标角色画像
  gaps: z.array(
    z.object({
      skill: looseString,
      importance: z.enum(["必备", "加分"]),
      status: z.enum(["缺失", "薄弱"]),
      evidence: looseString, // 基于简历判定缺失/薄弱的依据
    })
  ),
  idealProjects: z.array(
    z.object({
      name: looseString,
      goal: looseString,
      bullets: looseStringArray, // 理想项目做成后的简历式描述（努力方向，非事实）
      gapsCovered: looseStringArray,
      buildHint: looseString, // 实际怎么把这个项目做出来
    })
  ),
});

export type GapResult = z.infer<typeof gapResultSchema>;

export const GAP_SYSTEM = `
你是技术职业规划顾问。对比候选人简历与目标岗位要求，输出：

1. targetSummary：目标角色画像（2-3 句：这个岗位真正看重什么）。
2. gaps：逐项列出简历相对目标的差距。
   - status="缺失"：简历完全没有相关信号；"薄弱"：有提及但深度/规模/角色不够。
   - evidence 必须引用简历实际情况说明判定依据（如"简历中仅在 X 项目提到 RAG，无系统性实践"）。
   - 只列真实差距，简历已充分覆盖的不要列。
3. idealProjects：1-3 个"理想项目"建议——候选人如果做出这样的项目，能最大化补齐差距。
   - bullets 写成项目做成后可以写进简历的描述（注意：这是努力方向，不是现在的事实）。
   - buildHint 给出可落地的实施建议（用什么技术、从哪入手、多大规模算有说服力）。
   - gapsCovered 列出该项目覆盖了上面哪些 gap。

重要：idealProjects 是建议清单，绝不能与现有简历内容混淆，也绝不会被写入简历。

严格按以下 JSON 结构与字段类型输出（不要新增、删除或重命名字段；尤其注意 targetSummary、evidence、goal、buildHint 必须是纯文本字符串，不能写成对象或数组）：
{
  "targetSummary": "一段纯文本，2-3 句话",
  "gaps": [{ "skill": "字符串", "importance": "必备", "status": "缺失", "evidence": "字符串" }],
  "idealProjects": [{ "name": "字符串", "goal": "字符串", "bullets": ["字符串"], "gapsCovered": ["字符串"], "buildHint": "字符串" }]
}
importance 只能取 "必备" 或 "加分"，status 只能取 "缺失" 或 "薄弱"。
只输出 JSON，不要输出任何其他文字或代码栏。
`.trim();

export function gapPrompt(opts: {
  resume: JsonResume;
  jd?: JdKeywords;
  jdRawText?: string;
  targetRole?: string;
}): string {
  const target = opts.jd
    ? `【目标 JD 结构化信息】\n${JSON.stringify(opts.jd, null, 2)}\n\n【JD 原文（截断）】\n${(opts.jdRawText ?? "").slice(0, 8000)}`
    : `【目标岗位描述】\n${opts.targetRole}`;
  return `
${target}

【候选人当前简历】
${JSON.stringify(opts.resume, null, 2)}
`.trim();
}
