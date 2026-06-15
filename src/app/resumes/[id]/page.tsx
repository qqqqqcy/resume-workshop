"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import { AgentConsole, useAgentRun } from "@/components/AgentConsole";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeleteAction } from "@/components/ui/delete-action";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EditAction } from "@/components/ui/edit-action";
import { EmptyState as UiEmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { JsonResume } from "@/lib/resume/schema";

type ResumeDto = {
  id: string;
  kind: string;
  title: string;
  parentId: string | null;
  targetRole?: string | null;
  targetRoleNotes?: string[] | string | null;
  targetJobId?: string | null;
  resume: JsonResume;
};

type Job = { id: string; title?: string | null; company?: string | null };
type Evaluation = { id: string; totalScore: number; summary: string; result: EvaluationResult; createdAt: string; jobLabel?: string | null };
type EvaluationResult = {
  totalScore: number;
  summary: string;
  targetSummary: string;
  dimensions: Array<{ key: string; name: string; score: number; evidence: string[]; issues: string[]; suggestions: string[] }>;
  priorityIssues: Array<{ id: string; severity: string; scopePath?: string; problem: string; recommendation: string }>;
  gapItems: Array<{ skill: string; status: string; evidence: string; suggestedProjectDirection?: string }>;
};
type DiffRecord = { id: string; batchId?: string; path: string; before: unknown; after: unknown; reason: string; status: string; blockedReason?: string | null };
type DiffBatch = { batchId: string; status?: string; createdAt: string; evaluationId?: string | null; customGoals?: string[]; records: DiffRecord[] };

type ViewMode = "structured" | "json";

function normalizeOptionalItems(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item ?? "").trim()).filter(Boolean);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return normalizeOptionalItems(parsed);
    } catch {
      // legacy free-text value
    }
    return [trimmed];
  }
  return [];
}

function OptionalItemList({
  label,
  items,
  onChange,
  addLabel = "添加条目",
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  addLabel?: string;
  placeholder?: string;
}) {
  const updateItem = (index: number, value: string) => onChange(items.map((item, i) => (i === index ? value : item)));
  const removeItem = (index: number) => onChange(items.filter((_, i) => i !== index));

  return (
    <Label asChild>
      <div>
        <div className="flex items-center justify-between gap-2">
          <span>{label}</span>
          <Button type="button" onClick={() => onChange([...items, ""])} variant="ghost" size="sm" className="min-h-0 px-2 py-1 text-xs">
            ＋ {addLabel}
          </Button>
        </div>
      {items.length === 0 ? (
        <Button type="button" onClick={() => onChange([""])} variant="secondary" className="justify-start border-dashed px-3 py-3 text-left text-[var(--app-muted)] hover:border-[var(--app-accent)] hover:text-[var(--app-text)]">
          点击添加，可添加多条
        </Button>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="group relative flex items-start gap-2 pr-8">
              <DeleteAction label={`删除${label} ${index + 1}`} onClick={() => removeItem(index)} className="right-0 top-1 h-6 w-6 text-sm" />
              <span className="mt-3 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--app-accent-soft)] text-xs font-bold text-[var(--app-accent-dark)]">{index + 1}</span>
              <Textarea
                value={item}
                onChange={(e) => updateItem(index, e.target.value)}
                className="min-h-[4.2rem] flex-1"
                placeholder={placeholder}
              />
            </div>
          ))}
        </div>
      )}
      </div>
    </Label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="p-5">
      <h2 className="mb-3 text-sm font-semibold tracking-[-0.01em]">{title}</h2>
      {children}
    </Card>
  );
}

type WorkEntry = NonNullable<JsonResume["work"]>[number];
type ProjectEntry = NonNullable<JsonResume["projects"]>[number];
type EducationEntry = NonNullable<JsonResume["education"]>[number];
type SkillEntry = NonNullable<JsonResume["skills"]>[number];

function isFilled(value: string | undefined | null): value is string {
  return Boolean(value?.trim());
}

function formatDate(date: string | undefined) {
  if (!date) return "";
  const [year, month] = date.split("-");
  if (!year) return date;
  return month ? `${year}.${month.padStart(2, "0")}` : year;
}

function formatDateRange(startDate?: string, endDate?: string) {
  const start = formatDate(startDate);
  const end = endDate ? formatDate(endDate) : "至今";
  if (!start && !endDate) return "时间未填写";
  if (!start) return end;
  return `${start} - ${end}`;
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <UiEmptyState className="rounded-xl border-[var(--app-border)] px-4 py-5">{children}</UiEmptyState>;
}

function Tags({ items }: { items?: string[] }) {
  const tags = items?.filter(isFilled) ?? [];
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <Badge key={tag} variant="secondary" className="bg-[var(--app-surface-strong)] font-medium">
          {tag}
        </Badge>
      ))}
    </div>
  );
}

type DiffActions = {
  onPatch: (recordId: string, accept: boolean) => void;
  onUndo: (recordId: string) => void;
};

function DiffHoverCard({ diff, actions }: { diff: DiffRecord; actions?: DiffActions }) {
  return (
    <span className="absolute left-0 top-full z-20 hidden w-[min(26rem,calc(100vw-4rem))] pt-2 group-hover:block group-focus-within:block">
      <span className="block rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] p-3 text-xs leading-5 text-[var(--app-muted)] shadow-2xl">
        <span className="mb-2 flex items-center justify-between gap-2">
          <span className="font-bold text-[var(--app-text)]">{diff.status}</span>
          {diff.blockedReason && <span className="text-amber-700">已拦截</span>}
        </span>
        <span className="block">原因：{diff.reason || "未提供"}</span>
        {diff.blockedReason && <span className="mt-1 block text-amber-700">{diff.blockedReason}</span>}
        {actions && diff.status === "PENDING" && !diff.blockedReason && (
          <span className="mt-3 flex gap-2">
            <Button type="button" onClick={() => actions.onPatch(diff.id, true)} size="sm" className="min-h-0 px-2 py-1 text-xs">保留</Button>
            <Button type="button" onClick={() => actions.onPatch(diff.id, false)} variant="secondary" size="sm" className="min-h-0 px-2 py-1 text-xs">拒绝</Button>
          </span>
        )}
        {actions && diff.status === "ACCEPTED" && (
          <Button type="button" onClick={() => actions.onUndo(diff.id)} variant="secondary" size="sm" className="mt-3 min-h-0 px-2 py-1 text-xs">撤销</Button>
        )}
      </span>
    </span>
  );
}

type TextOp = { type: "equal" | "ins" | "del"; text: string };

function tokenizeDiffText(value: string) {
  return value.match(/[A-Za-z0-9]+|\s+|[^A-Za-z0-9\s]/g) ?? [];
}

function diffTextOps(before: string, after: string): TextOp[] {
  const a = tokenizeDiffText(before);
  const b = tokenizeDiffText(after);
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops: TextOp[] = [];
  const push = (type: TextOp["type"], text: string) => {
    const last = ops[ops.length - 1];
    if (last?.type === type) last.text += text;
    else ops.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("equal", a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push("del", a[i++]);
    else push("ins", b[j++]);
  }
  while (i < a.length) push("del", a[i++]);
  while (j < b.length) push("ins", b[j++]);
  return ops;
}

function diffArrayOps(before: string[], after: string[]): TextOp[] {
  const dp = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0));
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      dp[i][j] = before[i] === after[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops: TextOp[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) {
      ops.push({ type: "equal", text: before[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push({ type: "del", text: before[i++] });
    else ops.push({ type: "ins", text: after[j++] });
  }
  while (i < before.length) ops.push({ type: "del", text: before[i++] });
  while (j < after.length) ops.push({ type: "ins", text: after[j++] });
  return ops;
}

function DiffText({ text, diff, actions }: { text?: string; diff?: DiffRecord; actions?: DiffActions }) {
  if (!diff) return text ? <>{text}</> : null;
  const before = typeof text === "string" ? text : typeof diff.before === "string" ? diff.before : "";
  const after = typeof diff.after === "string" ? diff.after : JSON.stringify(diff.after);
  const ops = diffTextOps(before, after);
  return (
    <span className="group relative inline rounded-md decoration-[var(--app-faint)] decoration-1 underline-offset-4 hover:underline">
      {ops.map((op, index) => {
        if (op.type === "equal") return <span key={index}>{op.text}</span>;
        if (op.type === "ins") {
          return <span key={index} className="rounded bg-emerald-100 px-0.5 font-medium text-emerald-900">{op.text}</span>;
        }
        return <span key={index} className="rounded bg-rose-50 px-0.5 text-rose-700 line-through decoration-rose-400">{op.text}</span>;
      })}
      <DiffHoverCard diff={diff} actions={actions} />
    </span>
  );
}

function DiffTags({ items, diff, actions }: { items?: string[]; diff?: DiffRecord; actions?: DiffActions }) {
  if (!diff) return <Tags items={items} />;
  const before = items ?? [];
  const after = Array.isArray(diff.after) ? diff.after.map((item) => String(item)) : before;
  const ops = diffArrayOps(before, after);
  return (
    <div className="inline-flex flex-wrap gap-1.5 rounded-xl p-0.5">
      {ops.map((op, index) => {
        if (op.type === "equal") {
          return (
            <span key={`${op.type}-${op.text}-${index}`} className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface-strong)] px-2.5 py-1 text-xs font-medium text-[var(--app-muted)]">
              {op.text}
            </span>
          );
        }
        return (
          <span
            key={`${op.type}-${op.text}-${index}`}
            className={
              op.type === "ins"
                ? "group relative rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 decoration-[var(--app-faint)] decoration-1 underline-offset-4 hover:underline"
                : "group relative rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 line-through decoration-rose-400"
            }
          >
            {op.text}
            <DiffHoverCard diff={diff} actions={actions} />
          </span>
        );
      })}
    </div>
  );
}

function diffForPath(diffs: DiffRecord[] | undefined, path: string) {
  return diffs?.find((diff) => diff.path === path);
}

function valueAtPath(obj: unknown, path: string): unknown {
  let current = obj;
  for (const part of path.split(".")) {
    const match = /^([A-Za-z_$][\w$]*)(?:\[(\d+)\])?$/.exec(part);
    if (!match || current == null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[match[1]];
    if (match[2] !== undefined) {
      if (!Array.isArray(current)) return undefined;
      current = current[Number(match[2])];
    }
  }
  return current;
}

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function Highlights({ items, basePath, diffs, actions }: { items?: string[]; basePath?: string; diffs?: DiffRecord[]; actions?: DiffActions }) {
  const highlights = items?.filter(isFilled) ?? [];
  const extraDiffs = basePath
    ? diffs?.filter((diff) => {
        const match = new RegExp(`^${escapeRegExp(basePath)}\\[(\\d+)\\]$`).exec(diff.path);
        return match && Number(match[1]) >= highlights.length;
      }) ?? []
    : [];
  if (highlights.length === 0 && extraDiffs.length === 0) return null;
  return (
    <ul className="space-y-1.5 text-sm leading-6 text-[var(--app-muted)]">
      {highlights.map((item, i) => {
        const diff = basePath ? diffForPath(diffs, `${basePath}[${i}]`) : undefined;
        return (
          <li key={`${item}-${i}`} className="flex gap-2">
            <span className={`mt-[0.62rem] h-1.5 w-1.5 shrink-0 rounded-full ${diff ? "bg-emerald-500" : "bg-[var(--app-accent)]"}`} />
            <span><DiffText text={item} diff={diff} actions={actions} /></span>
          </li>
        );
      })}
      {extraDiffs.map((diff) => (
        <li key={diff.id} className="flex gap-2">
          <span className="mt-[0.62rem] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
          <span><DiffText diff={diff} actions={actions} /></span>
        </li>
      ))}
    </ul>
  );
}

function TimelineContent({
  period,
  title,
  subtitle,
  meta,
  summary,
  highlights,
  tags,
  basePath,
  diffs,
  actions,
}: {
  period: string;
  title: string;
  subtitle?: string;
  meta?: string;
  summary?: string;
  highlights?: string[];
  tags?: string[];
  basePath?: string;
  diffs?: DiffRecord[];
  actions?: DiffActions;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <div className="text-xs font-semibold leading-6 text-[var(--app-accent-dark)]">{period}</div>
      <div className="min-w-0 space-y-2">
        <div>
          <h3 className="text-base font-semibold tracking-[-0.02em] text-[var(--app-text)]">{title}</h3>
          {(subtitle || meta) && (
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-[var(--app-muted)]">
              {subtitle && <span>{subtitle}</span>}
              {meta && <span>{meta}</span>}
            </div>
          )}
        </div>
        {summary && <p className="text-sm leading-7 text-[var(--app-muted)]"><DiffText text={summary} diff={basePath ? diffForPath(diffs, `${basePath}.summary`) ?? diffForPath(diffs, `${basePath}.description`) : undefined} actions={actions} /></p>}
        <Highlights items={highlights} basePath={basePath ? `${basePath}.highlights` : undefined} diffs={diffs} actions={actions} />
        <DiffTags items={tags} diff={basePath ? diffForPath(diffs, `${basePath}.keywords`) : undefined} actions={actions} />
      </div>
    </div>
  );
}

function TimelineItem(props: {
  period: string;
  title: string;
  subtitle?: string;
  meta?: string;
  summary?: string;
  highlights?: string[];
  tags?: string[];
  basePath?: string;
  diffs?: DiffRecord[];
  actions?: DiffActions;
}) {
  return (
    <article className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] p-4">
      <TimelineContent {...props} />
    </article>
  );
}



function WorkList({ items, diffs, actions }: { items?: WorkEntry[]; diffs?: DiffRecord[]; actions?: DiffActions }) {
  if (!items?.length) return <EmptyState>暂无工作经历</EmptyState>;
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <TimelineItem
          key={`${item.name ?? "work"}-${item.position ?? "position"}-${i}`}
          period={formatDateRange(item.startDate, item.endDate)}
          title={item.position || item.name || "未填写职位 / 公司"}
          subtitle={[item.name, item.location].filter(isFilled).join(" · ")}
          summary={item.summary}
          highlights={item.highlights}
          basePath={`work[${i}]`}
          diffs={diffs}
          actions={actions}
        />
      ))}
    </div>
  );
}

function ProjectList({ items, diffs, actions }: { items?: ProjectEntry[]; diffs?: DiffRecord[]; actions?: DiffActions }) {
  if (!items?.length) return <EmptyState>暂无项目经历</EmptyState>;
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <TimelineItem
          key={`${item.name ?? "project"}-${i}`}
          period={formatDateRange(item.startDate, item.endDate)}
          title={item.name || "未填写项目名称"}
          subtitle={[item.entity, item.type, item.roles?.filter(isFilled).join(" / ")].filter(isFilled).join(" · ")}
          summary={item.description}
          highlights={item.highlights}
          tags={item.keywords}
          basePath={`projects[${i}]`}
          diffs={diffs}
          actions={actions}
        />
      ))}
    </div>
  );
}

function EducationList({ items }: { items?: EducationEntry[] }) {
  if (!items?.length) return <EmptyState>暂无教育经历</EmptyState>;
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <TimelineItem
          key={`${item.institution ?? "education"}-${i}`}
          period={formatDateRange(item.startDate, item.endDate)}
          title={item.institution || "未填写学校"}
          subtitle={[item.studyType, item.area].filter(isFilled).join(" · ")}
          meta={item.score ? `成绩：${item.score}` : undefined}
          tags={item.courses}
        />
      ))}
    </div>
  );
}

function SkillList({ items, diffs, actions }: { items?: SkillEntry[]; diffs?: DiffRecord[]; actions?: DiffActions }) {
  if (!items?.length) return <EmptyState>暂无技能</EmptyState>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item, i) => {
        const basePath = `skills[${i}]`;
        return (
          <div key={`${item.name ?? "skill"}-${i}`} className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="font-semibold tracking-[-0.01em]"><DiffText text={item.name || "未命名技能"} diff={diffForPath(diffs, `${basePath}.name`)} actions={actions} /></h3>
              {(item.level || diffForPath(diffs, `${basePath}.level`)) && <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-2.5 py-0.5 text-xs font-bold leading-5 text-[var(--app-muted)]"><DiffText text={item.level} diff={diffForPath(diffs, `${basePath}.level`)} actions={actions} /></span>}
            </div>
            <DiffTags items={item.keywords} diff={diffForPath(diffs, `${basePath}.keywords`)} actions={actions} />
          </div>
        );
      })}
    </div>
  );
}

function StructuredPreview({ resume, diffs, actions }: { resume: JsonResume; diffs?: DiffRecord[]; actions?: DiffActions }) {
  const basics = resume.basics;
  const location = [basics?.location?.city, basics?.location?.region, basics?.location?.countryCode].filter(isFilled).join(" · ");
  const infoItems = [
    basics?.email && `邮箱：${basics.email}`,
    basics?.phone && `电话：${basics.phone}`,
    basics?.url && `主页：${basics.url}`,
    location && `地点：${location}`,
    basics?.gender && `性别：${basics.gender}`,
    basics?.birthDate && `出生日期：${formatDate(basics.birthDate)}`,
  ].filter(isFilled);
  const certificates = (resume.certificates ?? []).filter((item) => [item.name, item.issuer, item.date, item.url].some(isFilled));
  const awards = (resume.awards ?? []).filter((item) => [item.title, item.awarder, item.date, item.summary].some(isFilled));
  const languages = (resume.languages ?? []).filter((item) => [item.language, item.fluency].some(isFilled));

  return (
    <div className="space-y-4">
      <Section title="基础信息">
        <div className="space-y-4">
          <div>
            <div className="text-xl font-semibold tracking-[-0.03em] text-[var(--app-text)]">{basics?.name || "未填写姓名"}</div>
            {basics?.label && <div className="mt-1 text-sm font-medium text-[var(--app-muted)]">{basics.label}</div>}
          </div>
          {infoItems.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {infoItems.map((item) => (
                <div key={item} className="rounded-xl bg-[var(--app-surface-muted)] px-3 py-2 text-sm text-[var(--app-muted)]">{item}</div>
              ))}
            </div>
          )}
          {basics?.summary && <p className="text-sm leading-7 text-[var(--app-muted)]"><DiffText text={basics.summary} diff={diffForPath(diffs, "basics.summary")} actions={actions} /></p>}
          <Tags items={basics?.profiles?.map((profile) => [profile.network, profile.username, profile.url].filter(isFilled).join(" · ")).filter(isFilled)} />
        </div>
      </Section>

      <Section title="工作经历"><WorkList items={resume.work} diffs={diffs} actions={actions} /></Section>
      <Section title="项目经历"><ProjectList items={resume.projects} diffs={diffs} actions={actions} /></Section>
      <Section title="教育经历"><EducationList items={resume.education} /></Section>
      <Section title="技能"><SkillList items={resume.skills} diffs={diffs} actions={actions} /></Section>

      {certificates.length > 0 && (
        <Section title="证书">
          <div className="space-y-3">
            {certificates.map((item, i) => (
              <TimelineItem
                key={`${item.name ?? "certificate"}-${i}`}
                period={formatDate(item.date) || "时间未填写"}
                title={item.name || item.url || "未填写证书"}
                subtitle={item.issuer}
                meta={item.url}
              />
            ))}
          </div>
        </Section>
      )}

      {awards.length > 0 && (
        <Section title="奖项">
          <div className="space-y-3">
            {awards.map((item, i) => (
              <TimelineItem
                key={`${item.title ?? "award"}-${i}`}
                period={formatDate(item.date) || "时间未填写"}
                title={item.title || "未填写奖项"}
                subtitle={item.awarder}
                summary={item.summary}
              />
            ))}
          </div>
        </Section>
      )}

      {languages.length > 0 && (
        <Section title="语言">
          <div className="space-y-3">
            {languages.map((item, i) => (
              <TimelineItem
                key={`${item.language ?? "language"}-${i}`}
                period="语言能力"
                title={item.language || item.fluency || "未填写语言"}
                subtitle={item.language ? item.fluency : undefined}
              />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function scoreColor(score: number) {
  if (score >= 80) return "text-emerald-700";
  if (score >= 60) return "text-amber-700";
  return "text-rose-700";
}

function Drawer({ open, title, onClose, children, wide = false }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent wide={wide}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-auto p-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export default function ResumeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<ResumeDto | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [selectedEvaluationId, setSelectedEvaluationId] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("structured");
  const [draft, setDraft] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [targetRoleNotes, setTargetRoleNotes] = useState<string[]>([]);
  const [jobId, setJobId] = useState("");
  const [customTargetItems, setCustomTargetItems] = useState<string[]>([]);
  const agent = useAgentRun();
  const [error, setError] = useState("");
  const [customGoalItems, setCustomGoalItems] = useState<string[]>([]);
  const [diffBatches, setDiffBatches] = useState<DiffBatch[]>([]);
  const [selectedDiffBatchId, setSelectedDiffBatchId] = useState("");
  const [gapResult, setGapResult] = useState<unknown>(null);
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<"evaluation" | "diff" | "gap" | null>(null);

  const load = useCallback(async () => {
    const [resumeRes, jobsRes, evalRes, optRes] = await Promise.all([
      fetch(`/api/resumes/${id}`),
      fetch("/api/jobs"),
      fetch(`/api/resumes/${id}/evaluations`),
      fetch(`/api/resumes/${id}/optimizations`),
    ]);
    if (resumeRes.ok) {
      const dto: ResumeDto = await resumeRes.json();
      setData(dto);
      setDraft(JSON.stringify(dto.resume, null, 2));
      setTargetRole(dto.targetRole ?? "");
      setTargetRoleNotes(normalizeOptionalItems(dto.targetRoleNotes));
    }
    if (jobsRes.ok) setJobs(await jobsRes.json());
    if (evalRes.ok) {
      const list: Evaluation[] = await evalRes.json();
      setEvaluations(list);
      if (selectedEvaluationId && !list.some((item) => item.id === selectedEvaluationId)) setSelectedEvaluationId("");
    }
    if (optRes.ok) {
      const payload: { batches?: DiffBatch[]; batchId: string | null; records: DiffRecord[]; createdAt?: string; status?: string } = await optRes.json();
      const list = payload.batches ?? (payload.batchId ? [{ batchId: payload.batchId, createdAt: payload.createdAt ?? new Date().toISOString(), status: payload.status, records: payload.records ?? [] }] : []);
      setDiffBatches(list);
      if (selectedDiffBatchId && !list.some((item) => item.batchId === selectedDiffBatchId)) setSelectedDiffBatchId("");
    }
  }, [id, selectedEvaluationId, selectedDiffBatchId]);

  useEffect(() => {
    void Promise.resolve().then(() => load().catch((err) => setError(err instanceof Error ? err.message : String(err))));
  }, [load]);

  const latest = evaluations[0];
  const selectedEvaluation = useMemo(
    () => evaluations.find((e) => e.id === selectedEvaluationId) ?? latest ?? null,
    [evaluations, latest, selectedEvaluationId]
  );
  const selectedOptimizationEvaluation = useMemo(
    () => evaluations.find((e) => e.id === selectedEvaluationId) ?? null,
    [evaluations, selectedEvaluationId]
  );
  const normalizedCustomGoals = useMemo(() => customGoalItems.map((item) => item.trim()).filter(Boolean), [customGoalItems]);
  const canRunOptimize = Boolean(selectedOptimizationEvaluation || normalizedCustomGoals.length > 0);
  const selectedDiffBatch = useMemo(
    () => diffBatches.find((batch) => batch.batchId === selectedDiffBatchId) ?? diffBatches[0] ?? null,
    [diffBatches, selectedDiffBatchId]
  );
  const diffs = selectedDiffBatch?.records ?? [];
  const diffBatchId = selectedDiffBatch?.batchId ?? null;
  const pendingDiffs = diffs.filter((d) => d.status === "PENDING" && !d.blockedReason);
  const unappliedDiffs = data
    ? diffs.filter((d) => !["REJECTED", "BLOCKED"].includes(d.status) && !d.blockedReason && !sameValue(valueAtPath(data.resume, d.path), d.after))
    : [];
  const diffActions: DiffActions = { onPatch: patchRecord, onUndo: undoRecord };

  async function saveMeta() {
    setError("");
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetRole, targetRoleNotes }),
    });
    if (!res.ok) setError((await res.json()).error ?? "保存失败");
    await load();
  }

  async function saveTitle() {
    if (editingTitle === null) return;
    const title = editingTitle.trim();
    // 空标题或未改动则直接退出编辑态。
    if (!title || title === data?.title) {
      setEditingTitle(null);
      return;
    }
    setError("");
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) {
      setError((await res.json()).error ?? "重命名失败");
      return;
    }
    setEditingTitle(null);
    await load();
  }

  async function saveJson() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(draft);
    } catch {
      setError("JSON 格式错误");
      return;
    }
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume: parsed }),
    });
    if (!res.ok) setError((await res.json()).error ?? "保存失败");
    await load();
  }

  async function runEvaluate() {
    setError("");
    try {
      await agent.run("评估简历", () =>
        fetch(`/api/resumes/${id}/evaluate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: jobId || undefined, customItems: customTargetItems, allowNoTarget: true }),
        })
      );
      await load();
      setDrawer("evaluation");
    } catch {
      // 失败原因已在执行浮窗中展示
    }
  }

  async function deleteEvaluation(evaluationId: string) {
    setError("");
    const res = await fetch(`/api/evaluations/${evaluationId}`, { method: "DELETE" });
    if (!res.ok) {
      setError((await res.json()).error ?? "删除评估失败");
      return;
    }
    if (selectedEvaluationId === evaluationId) setSelectedEvaluationId("");
    await load();
  }

  async function deleteDiffBatch(batchId: string) {
    setError("");
    const res = await fetch(`/api/optimization-batches/${batchId}`, { method: "DELETE" });
    if (!res.ok) {
      setError((await res.json()).error ?? "删除 Diff 记录失败");
      return;
    }
    if (selectedDiffBatchId === batchId) setSelectedDiffBatchId("");
    await load();
  }

  async function runOptimize() {
    setError("");
    if (!canRunOptimize) {
      setError("请选择一条评估，或至少填写一条基于内容的优化目标");
      return;
    }
    try {
      const result = await agent.run<{ batchId: string; records: DiffRecord[] }>("AI 优化", () =>
        fetch(`/api/resumes/${id}/optimize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customGoals: normalizedCustomGoals, evaluationId: selectedOptimizationEvaluation?.id }),
        })
      );
      const newBatch: DiffBatch = { batchId: result.batchId, createdAt: new Date().toISOString(), records: result.records ?? [] };
      setDiffBatches((prev) => [newBatch, ...prev.filter((batch) => batch.batchId !== result.batchId)]);
      setSelectedDiffBatchId(result.batchId);
      setDrawer("diff");
    } catch {
      // 失败原因已在执行浮窗中展示
    }
  }

  async function patchRecord(recordId: string, accept: boolean) {
    const res = await fetch(`/api/optimization-records/${recordId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    if (!res.ok) {
      setError((await res.json()).error ?? "操作失败");
      await load();
      return;
    }
    const result = await res.json().catch(() => ({}));
    setDiffBatches((prev) =>
      prev.map((batch) => ({
        ...batch,
        records: batch.records.map((d) => (d.id === recordId ? { ...d, status: result.status ?? (accept ? "ACCEPTED" : "REJECTED") } : d)),
      }))
    );
    await load();
  }

  async function applyPendingDiffs(accept: boolean) {
    setError("");
    const ids = (accept ? unappliedDiffs : pendingDiffs).map((d) => d.id);
    if (ids.length === 0) return;
    if (accept && diffBatchId) {
      const res = await fetch(`/api/optimization-batches/${diffBatchId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "in-place", recordIds: ids }),
      });
      if (!res.ok) {
        setError((await res.json()).error ?? "整体应用失败");
        await load();
        return;
      }
      await load();
      return;
    }
    const results = await Promise.all(ids.map((recordId) => fetch(`/api/optimization-records/${recordId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept: false }),
    })));
    const failed = results.find((res) => !res.ok);
    if (failed) setError((await failed.json()).error ?? "整体拒绝失败");
    setDiffBatches((prev) => prev.map((batch) => ({ ...batch, records: batch.records.map((d) => (ids.includes(d.id) ? { ...d, status: "REJECTED" } : d)) })));
    await load();
  }

  async function undoRecord(recordId: string) {
    const res = await fetch(`/api/optimization-records/${recordId}/undo`, { method: "POST" });
    if (!res.ok) {
      setError((await res.json()).error ?? "撤销失败");
      await load();
      return;
    }
    const result = await res.json().catch(() => ({}));
    setDiffBatches((prev) =>
      prev.map((batch) => ({
        ...batch,
        records: batch.records.map((d) => (d.id === recordId ? { ...d, status: result.status ?? "PENDING" } : d)),
      }))
    );
    await load();
  }

  async function runGap() {
    setError("");
    setGapResult(null);
    try {
      const result = await agent.run("补项目建议", () =>
        fetch(`/api/resumes/${id}/gap`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ evaluationId: selectedEvaluation?.id }),
        })
      );
      setGapResult(result);
      setDrawer("gap");
    } catch {
      // 失败原因已在执行浮窗中展示
    }
  }

  if (!data) {
    return <div className="rounded-[var(--radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[var(--shadow-card)] text-sm text-[var(--app-muted)]">加载中</div>;
  }

  return (
    <div className="page-shell-wide">
      <header className="page-header">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="group relative mb-2 flex flex-wrap items-center gap-2 pr-9">
              {editingTitle !== null ? (
                <input
                  autoFocus
                  value={editingTitle}
                  onChange={(e) => setEditingTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveTitle();
                    else if (e.key === "Escape") setEditingTitle(null);
                  }}
                  onBlur={saveTitle}
                  className="min-h-10 rounded-xl border border-[var(--app-border)] bg-[rgb(255_254_249/0.86)] px-3 py-2 text-sm outline-none transition focus:border-[color-mix(in_srgb,var(--app-accent),var(--app-border)_28%)] focus:bg-[var(--app-surface-strong)] focus:shadow-[0_0_0_4px_rgb(36_88_214/0.09)] page-title-sm w-auto min-w-[12rem] px-2 py-1"
                  aria-label="编辑简历名称"
                />
              ) : (
                <>
                  <h1 className="page-title-sm">{data.title}</h1>
                  <EditAction
                    label="重命名简历"
                    onClick={() => setEditingTitle(data.title)}
                    className="right-0 top-1/2 h-7 w-7 -translate-y-1/2"
                  />
                </>
              )}
              <Badge variant={data.kind === "BASE" ? "default" : "tailored"}>
                {data.kind === "BASE" ? "基础简历" : "定向简历"}
              </Badge>
            </div>
            <p className="text-sm leading-6 text-[var(--app-muted)]">以目标岗位为上下文进行评估、diff 优化与补项目建议。</p>
          </div>
        </div>
      </header>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800 mb-4">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <main className="space-y-4">
          <section className="rounded-[var(--radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">目标岗位</h2>
            <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full" aria-label="目标岗位" />
            <OptionalItemList label="补充说明" items={targetRoleNotes} onChange={setTargetRoleNotes} addLabel="补充说明" placeholder="例如：更偏向 AI 工程化 / 管理岗位 / 海外业务等" />
            <button type="button" onClick={saveMeta} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-border-strong)] hover:bg-[#f8f6ef] disabled:pointer-events-none disabled:opacity-50">保存目标岗位</button>
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-[-0.01em]">简历内容</h2>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setViewMode("structured")} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--app-muted)] transition hover:bg-[rgb(36_33_28/0.06)] hover:text-[var(--app-text)] disabled:pointer-events-none disabled:opacity-50">结构化预览</button>
                <button type="button" onClick={() => setViewMode("json")} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--app-muted)] transition hover:bg-[rgb(36_33_28/0.06)] hover:text-[var(--app-text)] disabled:pointer-events-none disabled:opacity-50">纯 JSON</button>
              </div>
            </div>
            {viewMode === "structured" ? (
              <StructuredPreview resume={data.resume} />
            ) : (
              <div className="space-y-3">
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-40 rounded-xl border border-[var(--app-border)] bg-[rgb(255_254_249/0.86)] px-3 py-2.5 text-sm leading-7 outline-none transition focus:border-[color-mix(in_srgb,var(--app-accent),var(--app-border)_28%)] focus:bg-[var(--app-surface-strong)] focus:shadow-[0_0_0_4px_rgb(36_88_214/0.09)] h-[36rem] font-mono text-xs" spellCheck={false} />
                <button type="button" onClick={saveJson} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-text)] bg-[var(--app-text)] px-4 py-2.5 text-sm font-semibold text-[var(--app-surface-strong)] shadow-[0_12px_28px_rgb(36_33_28/0.16)] transition hover:bg-[#38342d] disabled:pointer-events-none disabled:opacity-50">保存 JSON</button>
              </div>
            )}
          </section>
        </main>

        <aside className="space-y-4">
          <section className="rounded-[var(--radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">评估</h2>
            <Label>
              目标 JD
              <Select value={jobId} onValueChange={setJobId}>
                <SelectContent>
                  <SelectItem value="">不选择 JD</SelectItem>
                  {jobs.map((j) => (
                    <SelectItem key={j.id} value={j.id}>
                      {[j.company, j.title].filter(Boolean).join(" · ") || "未命名 JD"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Label>
            <OptionalItemList label="自定义目标" items={customTargetItems} onChange={setCustomTargetItems} addLabel="自定义目标" placeholder="例如：突出 RAG 工程经验、弱化管理表述" />
            <button type="button" onClick={runEvaluate} disabled={agent.busy} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-text)] bg-[var(--app-text)] px-4 py-2.5 text-sm font-semibold text-[var(--app-surface-strong)] shadow-[0_12px_28px_rgb(36_33_28/0.16)] transition hover:bg-[#38342d] disabled:pointer-events-none disabled:opacity-50">{agent.busy ? "处理中" : "评估"}</button>
            {evaluations.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--app-muted)]">历史评估（可多选参考）</div>
                <div className="grid gap-2">
                  {evaluations.slice(0, 5).map((evaluation) => (
                    <div
                      key={evaluation.id}
                      className={`group relative rounded-xl border p-2 pr-10 transition hover:border-[var(--app-border-strong)] hover:bg-[var(--app-surface-strong)] ${
                        selectedEvaluation?.id === evaluation.id ? "border-[var(--app-accent)] bg-[var(--app-accent-soft)]" : "border-[var(--app-border)] bg-[var(--app-surface-strong)]/65"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEvaluationId(evaluation.id);
                          setDrawer("evaluation");
                        }}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold">{evaluation.jobLabel || evaluation.result.targetSummary || "通用评估"}</span>
                          <span className={`text-sm font-bold ${scoreColor(evaluation.totalScore)}`}>{evaluation.totalScore}分</span>
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--app-faint)]">{new Date(evaluation.createdAt).toLocaleString("zh-CN")}</div>
                      </button>
                      <DeleteAction
                        label={`删除评估 ${evaluation.jobLabel || evaluation.result.targetSummary || "通用评估"}`}
                        confirmMessage="确定删除这条评估结果？关联的优化记录会保留，但不再关联该评估。"
                        onClick={() => deleteEvaluation(evaluation.id)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">AI 优化</h2>
            <Label>
              基于评估
              <Select value={selectedEvaluationId} onValueChange={setSelectedEvaluationId}>
                <SelectContent>
                  <SelectItem value="">不基于评估</SelectItem>
                  {evaluations.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {new Date(e.createdAt).toLocaleString("zh-CN")} · {e.totalScore}分
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Label>
            <OptionalItemList label="基于内容的优化目标" items={customGoalItems} onChange={setCustomGoalItems} addLabel="优化目标" placeholder="例如：精简个人简介、合并重复项目要点、统一表达风格" />
            {!canRunOptimize && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">请选择一条评估，或填写至少一条基于内容的优化目标。</div>}
            <button type="button" onClick={runOptimize} disabled={agent.busy || !canRunOptimize} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-text)] bg-[var(--app-text)] px-4 py-2.5 text-sm font-semibold text-[var(--app-surface-strong)] shadow-[0_12px_28px_rgb(36_33_28/0.16)] transition hover:bg-[#38342d] disabled:pointer-events-none disabled:opacity-50">生成 diff</button>
            {diffBatches.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--app-muted)]">Diff 记录（可多条平铺参考）</div>
                <div className="grid gap-2">
                  {diffBatches.slice(0, 5).map((batch) => {
                    const pendingCount = batch.records.filter((d) => d.status === "PENDING" && !d.blockedReason).length;
                    return (
                      <div
                        key={batch.batchId}
                        className={`group relative rounded-xl border p-2 pr-10 transition hover:border-[var(--app-border-strong)] hover:bg-[var(--app-surface-strong)] ${
                          selectedDiffBatch?.batchId === batch.batchId ? "border-[var(--app-accent)] bg-[var(--app-accent-soft)]" : "border-[var(--app-border)] bg-[var(--app-surface-strong)]/65"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDiffBatchId(batch.batchId);
                            setDrawer("diff");
                          }}
                          className="w-full text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold">{new Date(batch.createdAt).toLocaleString("zh-CN")}</span>
                            <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-2.5 py-0.5 text-xs font-bold leading-5 text-[var(--app-muted)]">{batch.records.length} 项</span>
                          </div>
                          {pendingCount > 0 && <div className="mt-1 text-[11px] text-[var(--app-muted)]">待处理 {pendingCount} 项</div>}
                        </button>
                        <DeleteAction
                          label={`删除 Diff 记录 ${new Date(batch.createdAt).toLocaleString("zh-CN")}`}
                          confirmMessage="确定删除这条 Diff 记录？该批次下所有 diff 明细都会删除。"
                          onClick={() => deleteDiffBatch(batch.batchId)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-[var(--shadow-card)] space-y-3">
            <h2 className="text-sm font-semibold tracking-[-0.01em]">根据差距补项目</h2>
            <p className="text-xs leading-6 text-[var(--app-muted)]">默认只生成努力方向建议，不会写入简历。</p>
            <button type="button" onClick={runGap} disabled={agent.busy || !selectedEvaluation} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-border-strong)] hover:bg-[#f8f6ef] disabled:pointer-events-none disabled:opacity-50">生成项目建议</button>
            {gapResult != null && (
              <button type="button" onClick={() => setDrawer("gap")} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-border-strong)] hover:bg-[#f8f6ef] disabled:pointer-events-none disabled:opacity-50 w-full">查看项目建议</button>
            )}
          </section>
        </aside>
      </div>

      <Drawer open={drawer === "evaluation"} title="评估结果" onClose={() => setDrawer(null)} wide>
        {evaluations.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {evaluations.map((evaluation) => (
              <article key={evaluation.id} className={`group relative space-y-4 rounded-2xl border border-stone-300 bg-amber-50/85 p-5 pr-12 shadow-sm ${selectedEvaluation?.id === evaluation.id ? "border-stone-700" : ""}`}>
                <DeleteAction
                  label={`删除评估 ${evaluation.jobLabel || evaluation.result.targetSummary || "通用评估"}`}
                  confirmMessage="确定删除这条评估结果？关联的优化记录会保留，但不再关联该评估。"
                  onClick={() => deleteEvaluation(evaluation.id)}
                />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold tracking-[-0.01em]">{evaluation.jobLabel || evaluation.result.targetSummary || "通用评估"}</h3>
                    <p className="mt-1 text-xs text-[var(--app-faint)]">{new Date(evaluation.createdAt).toLocaleString("zh-CN")}</p>
                  </div>
                  <div className={`text-3xl font-bold ${scoreColor(evaluation.totalScore)}`}>{evaluation.totalScore}</div>
                </div>
                <p className="text-sm leading-7 text-[var(--app-muted)]">{evaluation.summary}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setSelectedEvaluationId(evaluation.id)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-border-strong)] hover:bg-[#f8f6ef] disabled:pointer-events-none disabled:opacity-50 flex-1">
                    {selectedEvaluation?.id === evaluation.id ? "当前优化参考" : "设为优化参考"}
                  </button>
                </div>
                <div className="space-y-3">
                  {evaluation.result.dimensions.map((d) => (
                    <div key={d.key} className="rounded-xl border border-[var(--app-border)] p-3">
                      <div className="mb-1 flex items-center justify-between gap-3 text-sm font-semibold">
                        <span>{d.name}</span><span className={scoreColor(d.score)}>{d.score}</span>
                      </div>
                      {d.issues.length > 0 && <p className="text-xs leading-6 text-[var(--app-muted)]">问题：{d.issues.join("；")}</p>}
                    </div>
                  ))}
                </div>
                {evaluation.result.priorityIssues.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold text-[var(--app-muted)]">优先问题</h3>
                    <ul className="space-y-1 text-xs leading-6 text-[var(--app-muted)]">
                      {evaluation.result.priorityIssues.map((i, index) => <li key={i.id ? `${i.id}-${index}` : `priority-issue-${index}`}>[{i.severity}] {i.problem} → {i.recommendation}</li>)}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="text-sm text-[var(--app-muted)]">暂无评估结果</div>
        )}
      </Drawer>

      <Drawer open={drawer === "diff"} title="优化 Diff" onClose={() => setDrawer(null)} wide>
        {diffBatches.length > 0 ? (
          <div className="space-y-4">
            <div className="sticky top-0 z-10 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-strong)]/95 p-3 shadow-sm backdrop-blur">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Diff 记录平铺参考</h3>
                  <p className="text-xs leading-6 text-[var(--app-muted)]">允许保留多次生成记录；先在下方选择一条作为当前操作对象，再应用或拒绝。当前待处理 {pendingDiffs.length} 项，未应用 {unappliedDiffs.length} 项，共 {diffs.length} 项。</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => applyPendingDiffs(true)} disabled={unappliedDiffs.length === 0} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-text)] bg-[var(--app-text)] px-4 py-2.5 text-sm font-semibold text-[var(--app-surface-strong)] shadow-[0_12px_28px_rgb(36_33_28/0.16)] transition hover:bg-[#38342d] disabled:pointer-events-none disabled:opacity-50">应用当前记录</button>
                  <button type="button" onClick={() => applyPendingDiffs(false)} disabled={pendingDiffs.length === 0} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-border-strong)] hover:bg-[#f8f6ef] disabled:pointer-events-none disabled:opacity-50">拒绝当前记录</button>
                </div>
              </div>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {diffBatches.map((batch) => {
                const batchPending = batch.records.filter((d) => d.status === "PENDING" && !d.blockedReason).length;
                return (
                  <div
                    key={batch.batchId}
                    className={`group relative min-w-[16rem] rounded-2xl border p-3 pr-10 ${selectedDiffBatch?.batchId === batch.batchId ? "border-[var(--app-accent)] bg-[var(--app-accent-soft)]" : "border-[var(--app-border)] bg-[var(--app-surface-strong)]"}`}
                  >
                    <button type="button" onClick={() => setSelectedDiffBatchId(batch.batchId)} className="w-full text-left">
                      <div className="text-xs font-semibold">{new Date(batch.createdAt).toLocaleString("zh-CN")}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-2.5 py-0.5 text-xs font-bold leading-5 text-[var(--app-muted)]">共 {batch.records.length} 项</span>
                        {batchPending > 0 && <span className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold leading-5 text-amber-700">待处理 {batchPending}</span>}
                      </div>
                      {batch.customGoals && batch.customGoals.length > 0 && <div className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--app-muted)]">{batch.customGoals.join("；")}</div>}
                    </button>
                    <DeleteAction
                      label={`删除 Diff 记录 ${new Date(batch.createdAt).toLocaleString("zh-CN")}`}
                      confirmMessage="确定删除这条 Diff 记录？该批次下所有 diff 明细都会删除。"
                      onClick={() => deleteDiffBatch(batch.batchId)}
                    />
                  </div>
                );
              })}
            </div>
            {diffs.length > 0 ? (
              <StructuredPreview resume={data.resume} diffs={diffs} actions={diffActions} />
            ) : (
              <div className="text-sm text-[var(--app-muted)]">当前记录暂无 Diff</div>
            )}
          </div>
        ) : (
          <div className="text-sm text-[var(--app-muted)]">暂无优化 Diff</div>
        )}
      </Drawer>

      <Drawer open={drawer === "gap"} title="项目建议" onClose={() => setDrawer(null)}>
        {gapResult != null ? (
          <>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 mb-3">以下为努力方向建议，并非简历内容，请勿直接写入简历。</div>
            <pre className="overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--app-surface-muted)] p-3 font-mono text-xs leading-6 text-[var(--app-muted)]">
              {JSON.stringify(gapResult, null, 2)}
            </pre>
          </>
        ) : (
          <div className="text-sm text-[var(--app-muted)]">暂无项目建议</div>
        )}
      </Drawer>

      <AgentConsole run={agent} />
    </div>
  );
}
