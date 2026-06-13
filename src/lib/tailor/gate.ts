import type { JsonResume } from "@/lib/resume/schema";
import { getAtPath, setAtPath } from "@/lib/resume/path";
import { scrubAiPhrasesDeep } from "@/lib/prompts/shared";
import { checkClaimDiff } from "@/lib/optimization/claimGate";

export type TailorDiff = {
  path: string;
  kind: "replace" | "reorder";
  after: unknown;
  reason: string;
};

export type GatedDiff = TailorDiff & {
  before: unknown;
  rejected?: string; // 被闸门拦截的原因
};

// 收集简历中的事实锚点：公司名集合、全部日期、条目数量
function collectAnchors(resume: JsonResume) {
  return {
    companies: new Set((resume.work ?? []).map((w) => w.name ?? "")),
    workCount: resume.work?.length ?? 0,
    projectCount: resume.projects?.length ?? 0,
    dates: JSON.stringify(
      (resume.work ?? []).map((w) => [w.startDate ?? "", w.endDate ?? ""])
    ),
  };
}

// 确定性防编造闸门：逐个 diff 试应用并校验事实锚点不变；
// 违规的 diff 标记 rejected（带原因），不进入审阅列表的可接受集合。
export function gateDiffs(resume: JsonResume, diffs: TailorDiff[]): GatedDiff[] {
  const baseline = collectAnchors(resume);

  return diffs.map((diff) => {
    const before = getAtPath(resume, diff.path);
    if (before === undefined) {
      return { ...diff, before: null, rejected: `路径 ${diff.path} 在简历中不存在` };
    }

    // AI 腔确定性清洗
    const cleanedAfter = scrubAiPhrasesDeep(diff.after);

    let applied: JsonResume;
    try {
      applied = setAtPath(resume, diff.path, cleanedAfter);
    } catch (err) {
      return { ...diff, before, rejected: `应用失败：${err instanceof Error ? err.message : err}` };
    }

    const next = collectAnchors(applied);
    if (next.workCount !== baseline.workCount) {
      return { ...diff, after: cleanedAfter, before, rejected: "改写新增/删除了工作经历条目" };
    }
    if (next.projectCount !== baseline.projectCount) {
      return { ...diff, after: cleanedAfter, before, rejected: "改写新增/删除了项目条目" };
    }
    if (next.dates !== baseline.dates) {
      return { ...diff, after: cleanedAfter, before, rejected: "改写修改了工作经历日期" };
    }
    for (const c of next.companies) {
      if (!baseline.companies.has(c)) {
        return { ...diff, after: cleanedAfter, before, rejected: `改写引入了新公司名：${c}` };
      }
    }

    const claim = checkClaimDiff(before, cleanedAfter);
    if (claim.blocked) {
      return { ...diff, after: cleanedAfter, before, rejected: claim.reason ?? "疑似新增未经证实的事实" };
    }

    return { ...diff, after: cleanedAfter, before };
  });
}
