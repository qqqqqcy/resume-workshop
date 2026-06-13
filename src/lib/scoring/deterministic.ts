import type { JsonResume } from "@/lib/resume/schema";

// 确定性信号：不依赖 LLM 的客观度量，喂给 LLM judge 作为依据，
// 其中 structure / length 两个维度直接以确定性分数为准。

export type DeterministicSignals = {
  // 量化程度
  totalBullets: number;
  quantifiedBullets: number; // 含数字/百分比/倍数的 bullet 数
  quantifiedRatio: number;
  // 结构完整性（0-100）
  structureScore: number;
  structureIssues: string[];
  // 篇幅可读性（0-100）
  lengthScore: number;
  lengthIssues: string[];
};

const QUANT_RE = /\d+(\.\d+)?\s*(%|％|倍|万|亿|k|K|w|W|ms|s|秒|人|条|次|个|页|QPS|qps)|\d+%|提升\s*\d|降低\s*\d|\d{2,}/;

function allBullets(resume: JsonResume): string[] {
  const bullets: string[] = [];
  resume.work?.forEach((w) => bullets.push(...(w.highlights ?? [])));
  resume.projects?.forEach((p) => bullets.push(...(p.highlights ?? [])));
  return bullets;
}

export function computeDeterministicSignals(resume: JsonResume): DeterministicSignals {
  const bullets = allBullets(resume);
  const quantified = bullets.filter((b) => QUANT_RE.test(b));

  // --- 结构完整性 ---
  const structureIssues: string[] = [];
  let structureScore = 100;
  const dock = (points: number, issue: string) => {
    structureScore -= points;
    structureIssues.push(issue);
  };

  const b = resume.basics;
  if (!b?.name) dock(15, "缺少姓名");
  if (!b?.email && !b?.phone) dock(15, "缺少联系方式（邮箱/电话）");
  if (!b?.label) dock(5, "缺少求职意向/头衔（basics.label）");
  if (!b?.summary) dock(10, "缺少个人简介（basics.summary）");
  if (!resume.work?.length) dock(25, "缺少工作经历");
  resume.work?.forEach((w, i) => {
    if (!w.startDate) dock(3, `工作经历 ${i + 1}（${w.name ?? "?"}）缺少开始日期`);
    if (!w.position) dock(3, `工作经历 ${i + 1}（${w.name ?? "?"}）缺少职位`);
    if (!w.highlights?.length) dock(5, `工作经历 ${i + 1}（${w.name ?? "?"}）没有职责要点`);
  });
  if (!resume.education?.length) dock(10, "缺少教育经历");
  if (!resume.skills?.length) dock(10, "缺少技能清单");
  structureScore = Math.max(0, structureScore);

  // --- 篇幅可读性 ---
  const lengthIssues: string[] = [];
  let lengthScore = 100;
  const dockLen = (points: number, issue: string) => {
    lengthScore -= points;
    lengthIssues.push(issue);
  };

  resume.work?.forEach((w, i) => {
    const n = w.highlights?.length ?? 0;
    if (n > 8) dockLen(8, `工作经历 ${i + 1}（${w.name ?? "?"}）要点过多（${n} 条，建议 3-7 条）`);
    if (n > 0 && n < 2) dockLen(4, `工作经历 ${i + 1}（${w.name ?? "?"}）要点过少（${n} 条）`);
  });
  const longBullets = bullets.filter((x) => x.length > 90);
  if (longBullets.length > 0) {
    dockLen(
      Math.min(20, longBullets.length * 4),
      `${longBullets.length} 条要点超过 90 字，建议精简为单行可读`
    );
  }
  const totalChars = JSON.stringify(resume).length;
  if (totalChars > 18_000) dockLen(15, "整体内容偏长，可能超过 2 页 A4");
  lengthScore = Math.max(0, lengthScore);

  return {
    totalBullets: bullets.length,
    quantifiedBullets: quantified.length,
    quantifiedRatio: bullets.length ? Math.round((quantified.length / bullets.length) * 100) / 100 : 0,
    structureScore,
    structureIssues,
    lengthScore,
    lengthIssues,
  };
}
