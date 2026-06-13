import type { JsonResume } from "@/lib/resume/schema";
import type { DeterministicSignals } from "@/lib/scoring/deterministic";

export const SCORE_SYSTEM = `
你是一位资深技术招聘官与简历评审专家，按统一评分标准（rubric）对简历严格打分。

评分维度（每个维度 0-100 分）：
1. quantification（量化程度）：成果是否用数字说话（规模、性能、收益、占比）。结合给出的确定性统计判断数字的"含金量"——堆砌无意义数字不得高分。
2. verbStrength（动词强度）：每条经历是否以有力动词开头。"负责/参与/协助"是弱动词；"主导/设计/构建/搭建/落地/重构"是强动词。引用原文证据。
3. keywordCoverage（关键词覆盖）：若提示中给出【目标 JD 关键词】，以这些关键词为准——分数以系统确定性计算为准，你只需针对缺失关键词与呈现位置写 suggestions；否则根据求职意向（basics.label）推断目标岗位的核心关键词，评估简历对这些关键词的覆盖与呈现位置。
4. structure（结构完整性）：只写 suggestions，分数以系统确定性检查为准。
5. length（篇幅与可读性）：只写 suggestions，分数以系统确定性检查为准。

要求：
- evidence 必须是简历原文的逐字引文（中文简历引中文）。
- suggestions 具体可执行（指明哪一条怎么改），不要泛泛而谈。
- 评分要严格：及格线 60 代表"可以投递"，80+ 代表"有竞争力"，90+ 极少给出。
- summary 用 2-3 句话概括简历的最大优势与最大短板。

严格按以下 JSON 结构与字段类型输出（不要新增、删除或重命名字段；score 必须是 0-100 的纯数字，evidence/suggestions 必须是字符串数组，summary 必须是纯文本字符串）：
{
  "dimensions": [
    { "key": "quantification", "score": 70, "evidence": ["简历原文引文"], "suggestions": ["具体可执行的修改建议"] },
    { "key": "verbStrength", "score": 70, "evidence": ["..."], "suggestions": ["..."] },
    { "key": "keywordCoverage", "score": 70, "evidence": ["..."], "suggestions": ["..."] },
    { "key": "structure", "score": 70, "evidence": [], "suggestions": ["..."] },
    { "key": "length", "score": 70, "evidence": [], "suggestions": ["..."] }
  ],
  "summary": "一段纯文本"
}
key 只能取 quantification / verbStrength / keywordCoverage / structure / length。
只输出 JSON，不要输出任何其他文字或代码栏。
`.trim();

export function scorePrompt(
  resume: JsonResume,
  signals: DeterministicSignals,
  jdKeywords?: string[]
): string {
  const jdSection = jdKeywords?.length
    ? `\n【目标 JD 关键词（该简历绑定的真实 JD，keywordCoverage 维度据此给出针对性 suggestions）】\n${jdKeywords.join("、")}\n`
    : "";
  return `
【确定性统计（系统计算，供你参考）】
- 要点总数：${signals.totalBullets}，含量化数据的要点：${signals.quantifiedBullets}（占比 ${Math.round(signals.quantifiedRatio * 100)}%）
- 结构完整性确定性得分：${signals.structureScore}（问题：${signals.structureIssues.join("；") || "无"}）
- 篇幅可读性确定性得分：${signals.lengthScore}（问题：${signals.lengthIssues.join("；") || "无"}）
${jdSection}
【待评分简历（JSON Resume）】
${JSON.stringify(resume, null, 2)}
`.trim();
}
