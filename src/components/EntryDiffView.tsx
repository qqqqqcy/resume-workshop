"use client";

// 结构化 before/after 对照视图：
// - 纯字符串（如 basics.summary）：直接渲染文本
// - work/projects 条目对象：按字段分行对照，highlights 逐条列出，仅变化处标色
// - 未知结构（reorder 数组、skills 等）：回退 JSON 对照

const FIELD_LABELS: Record<string, string> = {
  name: "名称",
  position: "职位",
  summary: "概述",
  description: "描述",
  highlights: "要点",
  keywords: "关键词",
  roles: "角色",
  location: "地点",
  startDate: "开始时间",
  endDate: "结束时间",
  url: "链接",
  entity: "所属",
  type: "类型",
};

// 优先展示的字段顺序，其余字段按原有顺序排在后面
const FIELD_ORDER = ["name", "position", "summary", "description", "highlights"];

type EntryValue = string | string[];
type EntryLike = Record<string, EntryValue | undefined>;

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

// work/projects 条目形状：纯对象，且所有取值都是字符串或字符串数组
function isEntryLike(v: unknown): v is EntryLike {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  return Object.values(v).every((x) => x == null || typeof x === "string" || isStringArray(x));
}

function isEmpty(v: EntryValue | undefined): boolean {
  return v == null || (Array.isArray(v) ? v.length === 0 : v === "");
}

function BeforeAfterText({ before, after }: { before?: string; after?: string }) {
  return (
    <div className="space-y-1">
      {before !== undefined && <p className="diff-block diff-before">{before}</p>}
      {after !== undefined && <p className="diff-block diff-after">{after}</p>}
    </div>
  );
}

function HighlightsDiff({ before, after }: { before: string[]; after: string[] }) {
  const rows = Array.from({ length: Math.max(before.length, after.length) }, (_, i) => ({
    b: before[i],
    a: after[i],
  }));
  return (
    <ul className="space-y-1">
      {rows.map(({ b, a }, i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-0.5 shrink-0 text-xs text-[var(--app-faint)]">-</span>
          {b === a ? (
            <p className="whitespace-pre-wrap text-xs leading-6 text-[var(--app-muted)]">{b}</p>
          ) : (
            <div className="min-w-0 flex-1">
              <BeforeAfterText before={b} after={a} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function EntryFieldsDiff({ before, after }: { before: EntryLike; after: EntryLike }) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort((x, y) => {
    const ix = FIELD_ORDER.indexOf(x);
    const iy = FIELD_ORDER.indexOf(y);
    return (ix === -1 ? FIELD_ORDER.length : ix) - (iy === -1 ? FIELD_ORDER.length : iy);
  });

  return (
    <div className="space-y-3">
      {keys.map((key) => {
        const b = before[key];
        const a = after[key];
        if (isEmpty(b) && isEmpty(a)) return null;
        const changed = JSON.stringify(b) !== JSON.stringify(a);
        return (
          <div key={key}>
            <div className="diff-label">
              {FIELD_LABELS[key] ?? key}
              {changed && <span className="ml-2 font-normal text-emerald-700">已改写</span>}
            </div>
            {isStringArray(b) || isStringArray(a) ? (
              <HighlightsDiff before={isStringArray(b) ? b : []} after={isStringArray(a) ? a : []} />
            ) : changed ? (
              <BeforeAfterText before={b as string | undefined} after={a as string | undefined} />
            ) : (
              <p className="whitespace-pre-wrap text-xs leading-6 text-[var(--app-muted)]">{b as string}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function JsonFallback({ before, after }: { before: unknown; after: unknown }) {
  return (
    <div className="diff-grid">
      <div>
        <div className="diff-label">改写前</div>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--app-surface-muted)] p-3 font-mono text-xs leading-6 text-[var(--app-muted)]">
          {JSON.stringify(before, null, 2)}
        </pre>
      </div>
      <div>
        <div className="diff-label text-emerald-700">改写后</div>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-emerald-50 p-3 font-mono text-xs leading-6 text-emerald-900">
          {JSON.stringify(after, null, 2)}
        </pre>
      </div>
    </div>
  );
}

export function EntryDiffView({ before, after }: { before: unknown; after: unknown }) {
  if (typeof before === "string" && typeof after === "string") {
    return (
      <div className="space-y-2">
        <div className="diff-label">
          改写前 <span className="mx-1 font-normal">/</span>
          <span className="text-emerald-700">改写后</span>
        </div>
        <BeforeAfterText before={before} after={after} />
      </div>
    );
  }
  if (isEntryLike(before) && isEntryLike(after)) {
    return <EntryFieldsDiff before={before} after={after} />;
  }
  return <JsonFallback before={before} after={after} />;
}
