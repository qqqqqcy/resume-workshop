import type { JsonResume } from "@/lib/resume/schema";
import type { DeterministicSignals } from "@/lib/scoring/deterministic";
import type { TargetSnapshot } from "@/lib/evaluation/schema";

export const EVALUATION_SYSTEM = `你是严格的简历评估官。请基于源简历事实与目标上下文评估，不要编造候选人经历。
输出必须符合固定结构：totalScore、summary、targetSummary、dimensions、priorityIssues、gapItems、keywordCoverage。
priorityIssues 中尽量给出可定位到 JSON Resume 的 scopePath，例如 basics.summary、work[0]、work[0].highlights[2]、projects[1]。`;

export function evaluationPrompt(opts: {
  resume: JsonResume;
  target: TargetSnapshot;
  signals: DeterministicSignals;
  keywordCoverage?: { matched: string[]; missing: string[]; coverage: number };
}) {
  return `请评估下面的 JSON Resume。

目标上下文：
${JSON.stringify(opts.target, null, 2)}

确定性信号：
${JSON.stringify(opts.signals, null, 2)}

关键词覆盖：
${JSON.stringify(opts.keywordCoverage ?? null, null, 2)}

简历 JSON：
${JSON.stringify(opts.resume, null, 2)}

评分维度固定为：
1. role_fit（岗位匹配度，权重 25）
2. impact（成果量化与影响力，权重 25）
3. structure（结构与表达，权重 20）
4. keyword_coverage（关键词覆盖，权重 20）
5. truthfulness_risk（真实性风险，权重 10）

要求：
- totalScore 为 0-100 整数。
- evidence 必须引用或概括简历中真实存在的内容。
- gapItems 是能力差距，不是可直接写入简历的内容。
- 若无 JD，按 targetRole / customText / customItems 做通用岗位匹配评估；customItems 是用户逐条添加的自定义目标。
- 不要建议新增未经证实的事实。`;
}
