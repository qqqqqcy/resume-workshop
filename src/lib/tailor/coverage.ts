import type { JsonResume } from "@/lib/resume/schema";
import { keywordCoverage, resumeToSearchText, type CoverageResult } from "@/lib/matching/keywords";
import { setAtPath } from "@/lib/resume/path";

export type CoverageDiff = { path: string; after: unknown };

// 纯函数：基于已通过闸门的 diff 计算覆盖率增量（零 LLM 调用）。
// - afterCoverage：所有 diff 全部应用后的关键词覆盖率
// - addedKeywords：每条 diff 单独应用后，相对改写前新增命中的关键词（与 diffs 一一对应）
export function computeTailorCoverage(
  resume: JsonResume,
  diffs: CoverageDiff[],
  keywords: string[]
): { afterCoverage: CoverageResult; addedKeywords: string[][] } {
  const beforeMatched = new Set(keywordCoverage(keywords, resumeToSearchText(resume)).matched);

  const addedKeywords = diffs.map((diff) => {
    const single = setAtPath(resume, diff.path, diff.after);
    return keywordCoverage(keywords, resumeToSearchText(single)).matched.filter(
      (kw) => !beforeMatched.has(kw)
    );
  });

  const applied = diffs.reduce((acc, d) => setAtPath(acc, d.path, d.after), resume);
  const afterCoverage = keywordCoverage(keywords, resumeToSearchText(applied));

  return { afterCoverage, addedKeywords };
}
