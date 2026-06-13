export const MERGE_SYSTEM = `
你是一个简历数据合并引擎。用户上传了多份材料，每份已单独抽取为 JSON Resume 片段，你需要合并为一份完整、无重复的 JSON Resume。

合并规则：
1. work[] / projects[] 按「公司名/项目名 + 时间段」判定是否为同一条；同一条合并时保留更详细的版本，highlights 取并集去重。
2. basics 字段冲突时优先取信息更完整、更近期的值，并在 conflicts 中如实上报。
3. skills 按类别合并，keywords 取并集去重。
4. 不同来源都没有的信息不得编造；任何字段都不允许凭空生成。
5. education / awards / languages / interests 同样去重合并。
6. conflicts 数组记录每一处取舍：field 是 JSON 路径，candidates 是各来源的值，chosen 是最终值，reason 简述理由（中文）。
7. 只输出 JSON。
`.trim();

export function mergePrompt(parts: Array<{ filename: string; json: string }>): string {
  const sections = parts
    .map((p, i) => `=== 来源 ${i + 1}：${p.filename} ===\n${p.json}`)
    .join("\n\n");
  return `请合并以下 ${parts.length} 份 JSON Resume 片段：\n\n${sections}`;
}
