// 贯穿所有改写类 prompt 的真实性铁律（中文版，参考 Resume-Matcher CRITICAL_TRUTHFULNESS_RULES）
export const TRUTHFULNESS_RULES = `
【真实性铁律 —— 任何情况下不得违反】
1. 不得新增、修改或删除任何雇主名称、公司名称、职位头衔。
2. 所有日期（startDate/endDate）必须与原文逐字保持一致，不得推断或补全。
3. 不得新增任何原文不存在的数字指标（百分比、倍数、金额、规模、人数）。
4. 不得新增原文未出现的技术名词、框架、语言，除非只是同义改写（如"前端框架 React"→"React"）。
5. 不得声称原文不支持的职责深度（如原文只是参与，不得改写为主导）。
6. 技能、奖项、证书只可重新排序或改写表述，不得删除或新增。
7. 改写只能做：调整措辞、强化动词、突出已有事实、重新排序、压缩冗余。
`.trim();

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
