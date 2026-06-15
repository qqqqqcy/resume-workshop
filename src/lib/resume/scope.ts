import { z } from "zod";
import type { JsonResume } from "@/lib/resume/schema";
import { projectItemSchema, workItemSchema } from "@/lib/resume/schema";

const HIGHLIGHT_RE = /^highlight:(work|projects)\[(\d+)\]\.highlights\[(\d+)\]$/;
const ENTRY_RE = /^entry:(work|projects)\[(\d+)\]$/;
const SECTION_RE = /^section:(work|projects|skills|education|awards|certificates|languages|interests|publications|volunteer)$/;
const FIELD_RE = /^field:([A-Za-z_$][\w$]*(?:\[[0-9]+\])?(?:\.[A-Za-z_$][\w$]*(?:\[[0-9]+\])?)*)$/;

export function expandScope(resume: JsonResume, scope: string): string[] {
  if (scope === "whole") {
    return [
      ...(resume.basics?.summary ? ["basics.summary"] : []),
      ...(resume.work ?? []).flatMap((item, i) => [
        ...(item.summary ? [`work[${i}].summary`] : []),
        ...(item.highlights ?? []).map((_, j) => `work[${i}].highlights[${j}]`),
      ]),
      ...(resume.projects ?? []).flatMap((item, i) => [
        ...(item.description ? [`projects[${i}].description`] : []),
        ...(item.highlights ?? []).map((_, j) => `projects[${i}].highlights[${j}]`),
        ...(item.keywords?.length ? [`projects[${i}].keywords`] : []),
      ]),
      ...(resume.skills ?? []).flatMap((item, i) => [
        ...(item.name ? [`skills[${i}].name`] : []),
        ...(item.level ? [`skills[${i}].level`] : []),
        ...(item.keywords?.length ? [`skills[${i}].keywords`] : []),
      ]),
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

export function schemaForPath(path: string): z.ZodTypeAny {
  if (path === "basics.summary" || /\.(summary|description|name|level)$/.test(path) || /\.highlights\[\d+\]$/.test(path)) return z.string();
  if (/\.keywords$/.test(path)) return z.array(z.string());
  if (/^work\[\d+\]$/.test(path)) return workItemSchema;
  if (/^projects\[\d+\]$/.test(path)) return projectItemSchema;
  // section item schemas not yet specialized; unknown stays guarded by full resume schema after apply.
  return z.unknown();
}
