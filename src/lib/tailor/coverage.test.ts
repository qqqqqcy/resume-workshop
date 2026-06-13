import { describe, expect, it } from "vitest";
import { keywordCoverage, resumeToSearchText } from "@/lib/matching/keywords";
import type { JsonResume } from "@/lib/resume/schema";
import { computeTailorCoverage } from "./coverage";

// 固定 fixture：改写前只命中 JavaScript（5 个关键词命中 1 个 → 20%）
const resume: JsonResume = {
  basics: { name: "张三", label: "前端工程师", summary: "负责管理后台的日常开发" },
  work: [
    {
      name: "示例公司",
      position: "前端工程师",
      startDate: "2020-01",
      highlights: ["开发了内部管理后台"],
    },
  ],
  skills: [{ name: "编程语言", keywords: ["JavaScript"] }],
};

const keywords = ["React", "TypeScript", "微前端", "性能优化", "JavaScript"];

const diffs = [
  // 注入中文关键词「微前端」（CJK 子串匹配路径）
  { path: "basics.summary", after: "负责管理后台的日常开发，主导微前端架构落地" },
  // 注入 React / TypeScript（ASCII 词边界匹配）与中文「性能优化」
  {
    path: "work[0]",
    after: {
      name: "示例公司",
      position: "前端工程师",
      startDate: "2020-01",
      highlights: ["基于 React 与 TypeScript 重构管理后台，性能优化使首屏耗时降低 40%"],
    },
  },
];

describe("computeTailorCoverage", () => {
  it("afterCoverage 为全部 diff 应用后的覆盖率，且不低于 beforeCoverage", () => {
    const beforeCoverage = keywordCoverage(keywords, resumeToSearchText(resume));
    expect(beforeCoverage.coverage).toBe(20);
    expect(beforeCoverage.matched).toEqual(["JavaScript"]);

    const { afterCoverage } = computeTailorCoverage(resume, diffs, keywords);
    expect(afterCoverage.coverage).toBe(100);
    expect(afterCoverage.matched).toEqual(["React", "TypeScript", "微前端", "性能优化", "JavaScript"]);
    expect(afterCoverage.missing).toEqual([]);
    expect(afterCoverage.coverage).toBeGreaterThanOrEqual(beforeCoverage.coverage);
  });

  it("addedKeywords 为单独应用该 diff 后新增命中的关键词（含中文关键词）", () => {
    const { addedKeywords } = computeTailorCoverage(resume, diffs, keywords);
    expect(addedKeywords).toEqual([
      ["微前端"],
      ["React", "TypeScript", "性能优化"],
    ]);
  });

  it("不改变覆盖的 diff，addedKeywords 为空数组", () => {
    const { addedKeywords, afterCoverage } = computeTailorCoverage(
      resume,
      [{ path: "basics.summary", after: "负责管理后台的日常开发与维护" }],
      keywords
    );
    expect(addedKeywords).toEqual([[]]);
    expect(afterCoverage.coverage).toBe(20);
  });

  it("空 diff 列表时 afterCoverage 等于 beforeCoverage", () => {
    const beforeCoverage = keywordCoverage(keywords, resumeToSearchText(resume));
    const { afterCoverage, addedKeywords } = computeTailorCoverage(resume, [], keywords);
    expect(afterCoverage).toEqual(beforeCoverage);
    expect(addedKeywords).toEqual([]);
  });

  it("不修改入参 resume（纯函数）", () => {
    const snapshot = JSON.stringify(resume);
    computeTailorCoverage(resume, diffs, keywords);
    expect(JSON.stringify(resume)).toBe(snapshot);
  });
});
