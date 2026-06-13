import { z } from "zod";
import type { JsonResume } from "@/lib/resume/schema";
import { getAtPath } from "@/lib/resume/path";
import { projectItemSchema, workItemSchema } from "@/lib/resume/schema";

export const optimizeScopeSchema = z.string().min(1);

const HIGHLIGHT_RE = /^highlight:(work|projects)\[(\d+)\]\.highlights\[(\d+)\]$/;
const ENTRY_RE = /^entry:(work|projects)\[(\d+)\]$/;
const SECTION_RE = /^section:(work|projects|skills|education|awards|certificates|languages|interests|publications|volunteer)$/;
const FIELD_RE = /^field:([A-Za-z_$][\w$]*(?:\[[0-9]+\])?(?:\.[A-Za-z_$][\w$]*(?:\[[0-9]+\])?)*)$/;

export function expandScope(resume: JsonResume, scope: string): string[] {
  if (scope === "whole") {
    return [
      ...(resume.basics?.summary ? ["basics.summary"] : []),
      ...(resume.work ?? []).map((_, i) => `work[${i}]`),
      ...(resume.projects ?? []).map((_, i) => `projects[${i}]`),
      ...(resume.skills ?? []).map((_, i) => `skills[${i}]`),
    ];
  }

  const section = SECTION_RE.exec(scope);
  if (section) {
    const key = section[1] as keyof JsonResume;
    const value = resume[key];
    if (!Array.isArray(value)) return [];
    return value.map((_, i) => `${key}[${i}]`);
  }

  const entry = ENTRY_RE.exec(scope);
  if (entry) return [`${entry[1]}[${entry[2]}]`];

  const highlight = HIGHLIGHT_RE.exec(scope);
  if (highlight) return [`${highlight[1]}[${highlight[2]}].highlights[${highlight[3]}]`];

  const field = FIELD_RE.exec(scope);
  if (field) return [field[1]];

  // 兼容直接传 canonical path 的高级用法
  return [scope];
}

export function labelForPath(resume: JsonResume, path: string): string {
  const value = getAtPath(resume, path);
  if (path === "basics.summary") return "个人简介";
  const work = /^work\[(\d+)\](?:\.highlights\[(\d+)\])?$/.exec(path);
  if (work) {
    const item = resume.work?.[Number(work[1])];
    const base = [item?.name, item?.position].filter(Boolean).join(" / ") || `工作经历 ${Number(work[1]) + 1}`;
    return work[2] ? `${base} · 要点 ${Number(work[2]) + 1}` : base;
  }
  const project = /^projects\[(\d+)\](?:\.highlights\[(\d+)\])?$/.exec(path);
  if (project) {
    const item = resume.projects?.[Number(project[1])];
    const base = item?.name || `项目 ${Number(project[1]) + 1}`;
    return project[2] ? `${base} · 要点 ${Number(project[2]) + 1}` : base;
  }
  if (typeof value === "string") return value.slice(0, 40) || path;
  return path;
}

export function schemaForPath(path: string): z.ZodTypeAny {
  if (path === "basics.summary" || /\.highlights\[\d+\]$/.test(path)) return z.string();
  if (/^work\[\d+\]$/.test(path)) return workItemSchema;
  if (/^projects\[\d+\]$/.test(path)) return projectItemSchema;
  // section item schemas not yet specialized; unknown stays guarded by full resume schema after apply.
  return z.unknown();
}
