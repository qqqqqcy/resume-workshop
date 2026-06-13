import { z } from "zod";
import { looseString, looseStringArray, looseNumber } from "@/lib/prompts/coerce";
import type { CoverageResult } from "@/lib/matching/keywords";
import type { DeterministicSignals } from "./deterministic";

// Rubric v1：五维度加权总分 100
export const RUBRIC_VERSION = "v1";

export const RUBRIC_DIMENSIONS = [
  { key: "quantification", name: "量化程度", weight: 25, method: "hybrid" },
  { key: "verbStrength", name: "动词强度", weight: 20, method: "llm" },
  { key: "keywordCoverage", name: "关键词覆盖", weight: 20, method: "llm" },
  { key: "structure", name: "结构完整性", weight: 20, method: "deterministic" },
  { key: "length", name: "篇幅与可读性", weight: 15, method: "deterministic" },
] as const;

export type DimensionKey = (typeof RUBRIC_DIMENSIONS)[number]["key"];

// LLM judge 的输出 schema（容错：模型常把 score 输出成字符串、evidence 成对象等）
export const llmJudgeSchema = z.object({
  dimensions: z.array(
    z.object({
      key: looseString,
      score: looseNumber, // 0-100
      evidence: looseStringArray, // 简历原文引文
      suggestions: looseStringArray,
    })
  ),
  summary: looseString,
});

export type ScoredDimension = {
  key: string;
  name: string;
  score: number;
  weight: number;
  evidence: string[];
  suggestions: string[];
};

// 聚合：LLM 维度分 + 确定性覆盖（structure/length 以确定性分数为准，LLM 只留建议）。
// keywordSignal（可选）：传入真实 JD 关键词覆盖结果时，keywordCoverage 维度同样以确定性分数为准；
// 不传时该维度行为与原先完全一致（取 LLM 分）。
export function aggregateScores(
  llm: z.infer<typeof llmJudgeSchema>,
  signals: DeterministicSignals,
  keywordSignal?: CoverageResult
): { totalScore: number; dimensions: ScoredDimension[]; summary: string } {
  const dimensions: ScoredDimension[] = RUBRIC_DIMENSIONS.map((def) => {
    const fromLlm = llm.dimensions.find((d) => d.key === def.key);
    let score = clamp(Math.round(fromLlm?.score ?? 0));
    let evidence = fromLlm?.evidence ?? [];

    if (def.key === "structure") {
      score = signals.structureScore;
      evidence = signals.structureIssues.length ? signals.structureIssues : ["结构完整，无缺失项"];
    } else if (def.key === "length") {
      score = signals.lengthScore;
      evidence = signals.lengthIssues.length ? signals.lengthIssues : ["篇幅适中"];
    } else if (def.key === "keywordCoverage" && keywordSignal) {
      score = keywordSignal.coverage;
      evidence = [
        `JD 关键词命中 ${keywordSignal.matched.length}/${keywordSignal.matched.length + keywordSignal.missing.length}`,
        ...(keywordSignal.missing.length
          ? [`缺失关键词：${keywordSignal.missing.join("、")}`]
          : ["JD 关键词全部覆盖"]),
      ];
    }

    return {
      key: def.key,
      name: def.name,
      score,
      weight: def.weight,
      evidence,
      suggestions: fromLlm?.suggestions ?? [],
    };
  });

  const totalScore = Math.round(
    dimensions.reduce((sum, d) => sum + (d.score * d.weight) / 100, 0)
  );

  return { totalScore, dimensions, summary: llm.summary };
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, n));
}
