import { describe, expect, it } from "vitest";
import type { CoverageResult } from "@/lib/matching/keywords";
import type { DeterministicSignals } from "./deterministic";
import { aggregateScores, type llmJudgeSchema } from "./rubric";
import type { z } from "zod";

const signals: DeterministicSignals = {
  totalBullets: 10,
  quantifiedBullets: 5,
  quantifiedRatio: 0.5,
  structureScore: 90,
  structureIssues: ["缺少个人简介（basics.summary）"],
  lengthScore: 80,
  lengthIssues: ["1 条要点超过 90 字，建议精简为单行可读"],
};

const llm: z.infer<typeof llmJudgeSchema> = {
  dimensions: [
    { key: "quantification", score: 70, evidence: ["完成 40% 性能提升"], suggestions: ["补充收益数据"] },
    { key: "verbStrength", score: 60, evidence: ["负责管理后台"], suggestions: ["改用强动词"] },
    {
      key: "keywordCoverage",
      score: 55,
      evidence: ["简历提到 React"],
      suggestions: ["在 summary 中补充 TypeScript"],
    },
    { key: "structure", score: 0, evidence: [], suggestions: ["补充个人简介"] },
    { key: "length", score: 0, evidence: [], suggestions: ["精简长要点"] },
  ],
  summary: "整体尚可。",
};

function dim(result: ReturnType<typeof aggregateScores>, key: string) {
  const d = result.dimensions.find((x) => x.key === key);
  if (!d) throw new Error(`维度不存在：${key}`);
  return d;
}

describe("aggregateScores", () => {
  it("不传 keywordSignal：keywordCoverage 取 LLM 分，行为与原先一致", () => {
    const result = aggregateScores(llm, signals);

    const kw = dim(result, "keywordCoverage");
    expect(kw.score).toBe(55);
    expect(kw.evidence).toEqual(["简历提到 React"]);
    expect(kw.suggestions).toEqual(["在 summary 中补充 TypeScript"]);

    // structure/length 仍以确定性分数为准
    expect(dim(result, "structure").score).toBe(90);
    expect(dim(result, "length").score).toBe(80);

    // 70*0.25 + 60*0.20 + 55*0.20 + 90*0.20 + 80*0.15 = 70.5 → 71
    expect(result.totalScore).toBe(71);
    expect(result.summary).toBe("整体尚可。");
  });

  it("传 keywordSignal：keywordCoverage 分数取确定性 coverage，evidence 含缺失关键词，suggestions 仍来自 LLM", () => {
    const keywordSignal: CoverageResult = {
      matched: ["React", "微前端"],
      missing: ["TypeScript", "性能优化"],
      coverage: 50,
    };
    const result = aggregateScores(llm, signals, keywordSignal);

    const kw = dim(result, "keywordCoverage");
    expect(kw.score).toBe(50);
    expect(kw.evidence).toEqual(["JD 关键词命中 2/4", "缺失关键词：TypeScript、性能优化"]);
    expect(kw.suggestions).toEqual(["在 summary 中补充 TypeScript"]);

    // 其余维度不受影响
    expect(dim(result, "quantification").score).toBe(70);
    expect(dim(result, "structure").score).toBe(90);
    expect(dim(result, "length").score).toBe(80);

    // 70*0.25 + 60*0.20 + 50*0.20 + 90*0.20 + 80*0.15 = 69.5 → 70
    expect(result.totalScore).toBe(70);
  });

  it("传 keywordSignal 且全部命中：evidence 标注全覆盖", () => {
    const keywordSignal: CoverageResult = { matched: ["React"], missing: [], coverage: 100 };
    const kw = dim(aggregateScores(llm, signals, keywordSignal), "keywordCoverage");
    expect(kw.score).toBe(100);
    expect(kw.evidence).toEqual(["JD 关键词命中 1/1", "JD 关键词全部覆盖"]);
  });
});
