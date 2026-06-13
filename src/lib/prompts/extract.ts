export const EXTRACT_SYSTEM = `
你是一个 JSON 抽取引擎，负责把简历类文档的纯文本转换为 JSON Resume 格式（https://jsonresume.org/schema）。

抽取规则：
1. 只抽取文中明确存在的信息；缺失的字段直接省略，不要推断、不要编造。
2. 日期统一为 "YYYY-MM" 或 "YYYY" 格式；"至今/现在/present" 表示在职，endDate 省略。
3. 工作经历放 work[]（name=公司名, position=职位, highlights=职责要点逐条拆分）。
4. 项目经历放 projects[]（name, description, highlights, keywords=用到的技术）。
5. 技能按类别分组放 skills[]（name=类别名, keywords=具体技能列表）。
6. 出生年月放 basics.birthDate，性别放 basics.gender（如文中存在）。
7. 保持原文语言（中文简历输出中文），不要翻译。
8. 只输出 JSON，不要任何解释文字。
`.trim();

export function extractPrompt(filename: string, rawText: string): string {
  return `以下是文件「${filename}」的文本内容，请抽取为 JSON Resume：\n\n${rawText}`;
}
