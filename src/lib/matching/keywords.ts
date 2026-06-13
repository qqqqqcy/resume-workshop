// CJK 感知的关键词匹配。
// 陷阱：英文 \b 词边界对中文无效（CJK 字符不属于 \w），照搬 Resume-Matcher 的
// 正则会导致中文关键词永远匹配失败 —— 因此按字符集分支。

const CJK_RE = /[一-鿿㐀-䶿]/;

export function keywordInText(keyword: string, text: string): boolean {
  const kw = keyword.trim();
  if (!kw) return false;
  if (CJK_RE.test(kw)) {
    // 中文关键词：直接子串匹配（中文无词边界概念）
    return text.includes(kw);
  }
  // ASCII 关键词：词边界匹配，避免 "Go" 命中 "Google"、"React" 命中 "Reactive"
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`, "i").test(text);
}

export type CoverageResult = {
  matched: string[];
  missing: string[];
  coverage: number; // 0-100
};

export function keywordCoverage(keywords: string[], text: string): CoverageResult {
  // 匹配是大小写不敏感的，去重也按小写归一（保留首次出现的原始写法）
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of keywords) {
    const kw = raw.trim();
    if (!kw || seen.has(kw.toLowerCase())) continue;
    seen.add(kw.toLowerCase());
    unique.push(kw);
  }
  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of unique) {
    (keywordInText(kw, text) ? matched : missing).push(kw);
  }
  const coverage = unique.length === 0 ? 0 : Math.round((matched.length / unique.length) * 100);
  return { matched, missing, coverage };
}

// 把简历对象拍平为可搜索纯文本
export function resumeToSearchText(resume: unknown): string {
  const parts: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") parts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(resume);
  return parts.join("\n");
}
