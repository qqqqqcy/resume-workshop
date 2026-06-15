import { z } from "zod";
import { looseNumber, looseString, looseStringArray } from "@/lib/prompts/coerce";

export const EVALUATION_RUBRIC_VERSION = "v2";

export const evaluationDimensionKeys = [
  "role_fit",
  "impact",
  "structure",
  "keyword_coverage",
  "truthfulness_risk",
] as const;

export const evaluationResultSchema = z.object({
  totalScore: looseNumber,
  summary: looseString,
  targetSummary: looseString,
  dimensions: z.array(
    z.object({
      key: z.enum(evaluationDimensionKeys),
      name: looseString,
      score: looseNumber,
      weight: looseNumber,
      evidence: looseStringArray,
      issues: looseStringArray,
      suggestions: looseStringArray,
    })
  ),
  priorityIssues: z.array(
    z.object({
      id: looseString,
      severity: z.enum(["high", "medium", "low"]),
      scopePath: looseString.optional(),
      problem: looseString,
      recommendation: looseString,
    })
  ),
  gapItems: z.array(
    z.object({
      skill: looseString,
      status: z.enum(["missing", "weak"]),
      evidence: looseString,
      suggestedProjectDirection: looseString.optional(),
    })
  ),
  keywordCoverage: z
    .object({
      matched: looseStringArray,
      missing: looseStringArray,
      coverage: looseNumber,
    })
    .optional(),
});

export type EvaluationResult = z.infer<typeof evaluationResultSchema>;

export type TargetSnapshot = {
  mode: "DEFAULT_ROLE" | "JOB" | "CUSTOM" | "NONE";
  targetRole?: string;
  customText?: string;
  customItems?: string[];
  job?: {
    id: string;
    title?: string | null;
    company?: string | null;
    rawText?: string;
    keywords?: unknown;
  };
};

export function normalizeEvaluationResult(result: EvaluationResult): EvaluationResult {
  const totalScore = Math.max(0, Math.min(100, Math.round(result.totalScore)));
  return {
    ...result,
    totalScore,
    dimensions: result.dimensions.map((d) => ({
      ...d,
      score: Math.max(0, Math.min(100, Math.round(d.score))),
      weight: Math.max(0, Math.round(d.weight)),
    })),
  };
}
