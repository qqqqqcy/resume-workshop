// AI 腔黑名单：确定性后处理替换（中英文）
export const AI_PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  // 中文 AI 腔
  [/赋能/g, "支撑"],
  [/作为抓手/g, "作为切入点"],
  [/颗粒度/g, "粒度"],
  [/深耕/g, "长期专注"],
  [/致力于/g, "负责"],
  [/极大地提升/g, "提升"],
  [/有效地?提升/g, "提升"],
  [/成功地/g, ""],
  // 英文 AI 腔（参考 Resume-Matcher refinement.py）
  [/\bspearheaded\b/gi, "led"],
  [/\bleveraged\b/gi, "used"],
  [/\bsynergized?\b/gi, "combined"],
  [/\butilized\b/gi, "used"],
  [/\borchestrated\b/gi, "coordinated"],
];

export function removeAiPhrases(text: string): string {
  let result = text;
  for (const [pattern, replacement] of AI_PHRASE_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

// 对简历对象做深度 AI 腔清洗（只处理字符串字段）
export function scrubAiPhrasesDeep<T>(value: T): T {
  if (typeof value === "string") return removeAiPhrases(value) as T;
  if (Array.isArray(value)) return value.map(scrubAiPhrasesDeep) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, scrubAiPhrasesDeep(v)])
    ) as T;
  }
  return value;
}
