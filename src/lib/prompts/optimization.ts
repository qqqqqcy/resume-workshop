import type { JsonResume } from "@/lib/resume/schema";
import type { EvaluationResult, TargetSnapshot } from "@/lib/evaluation/schema";

export const OPTIMIZATION_SYSTEM = `你是简历改写助手。你只能做措辞优化、结构调整、压缩冗余、突出已有事实。
严禁新增源简历中不存在的公司、职位、日期、数字指标、技术名词、职责深度、奖项或证书。
最终必须提交 diff 数组，每条 diff 只包含 path、after、reason。`;

export function optimizationPrompt(opts: {
  resume: JsonResume;
  target: TargetSnapshot | null;
  evaluation: EvaluationResult | null;
  scope: string;
  paths: string[];
  customGoal?: string;
  customGoals?: string[];
}) {
  return `请基于以下上下文生成简历优化 diff。

目标上下文：
${JSON.stringify(opts.target, null, 2)}

评估结果：
${JSON.stringify(opts.evaluation, null, 2)}

用户选择的优化范围：${opts.scope}
允许改写的 JSON path：
${opts.paths.map((p) => `- ${p}`).join("\n")}

基于内容的优化目标：
${(opts.customGoals?.length ? opts.customGoals : opts.customGoal ? [opts.customGoal] : []).map((goal, index) => `${index + 1}. ${goal}`).join("\n") || "无"}

源简历 JSON：
${JSON.stringify(opts.resume, null, 2)}

要求：
- 只返回允许 path 的 diff。
- after 必须与 path 对应的数据类型一致。
- 优先生成细粒度 diff：个人简介、工作/项目概述、单条 highlights、项目 keywords、技能名称/等级/keywords；不要把整段 work[0] / projects[0] / skills[0] 作为一个大对象改写。
- 如果 path 是 work[0].summary、projects[0].description 或 work[0].highlights[1] 这类文本字段，after 是字符串。
- 如果 path 是 projects[0].keywords 或 skills[0].keywords，after 是完整 string[]。
- 只有在字段级 path 无法表达变化时，才允许 work[0] 或 projects[0] 这类完整对象。
- 不要新增未被源简历支持的事实。`;
}
