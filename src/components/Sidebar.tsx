"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type ResumeItem = {
  id: string;
  title: string;
  kind: string;
  targetRole?: string | null;
  children?: ResumeItem[];
};

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [resumes, setResumes] = useState<ResumeItem[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetch("/api/resumes")
      .then((r) => (r.ok ? r.json() : []))
      .then(setResumes)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createResume() {
    const title = window.prompt("基础简历名称", "基础简历");
    if (!title) return;
    const targetRole = window.prompt("目标岗位（可稍后修改）", "");
    const res = await fetch("/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, targetRole, resume: { basics: { name: title } } }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "新增失败");
      return;
    }
    load();
    router.push(`/resumes/${data.id}`);
  }

  async function removeResume(id: string) {
    if (!window.confirm("确定删除该基础简历及其定向版本？")) return;
    const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "删除失败");
      return;
    }
    load();
    if (pathname?.includes(id)) router.push("/resumes");
  }

  return (
    <aside className="app-sidebar" aria-label="主导航">
      <Link href="/" className="app-brand" aria-label="简历工坊首页">
        <span className="app-brand-mark">简</span>
        <span>
          <span className="app-brand-title">简历工坊</span>
          <span className="app-brand-subtitle">基础简历工作台</span>
        </span>
      </Link>

      <div className="mt-6 flex items-center justify-between gap-2 px-1 text-xs font-semibold text-[var(--app-muted)]">
        <span>基础简历</span>
        <button type="button" onClick={createResume} className="ui-button ui-button-ghost px-2 py-1 text-xs">
          + 新增
        </button>
      </div>

      {error && <div className="ui-alert ui-alert-danger mt-3 text-xs">{error}</div>}

      <nav className="app-nav mt-3">
        {resumes.length === 0 ? (
          <Link href="/onboarding" className="app-nav-link">
            <span className="app-nav-glyph" aria-hidden="true">建</span>
            <span>创建第一份基础简历</span>
          </Link>
        ) : (
          resumes.map((r) => (
            <div key={r.id} className="space-y-1">
              <div className="group flex items-center gap-1">
                <Link href={`/resumes/${r.id}`} className="app-nav-link flex-1">
                  <span className="app-nav-glyph" aria-hidden="true">基</span>
                  <span className="min-w-0 flex-1 truncate">
                    {r.title}
                    {r.targetRole && <span className="block truncate text-[10px] text-[var(--app-faint)]">{r.targetRole}</span>}
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={`删除 ${r.title}`}
                  onClick={() => removeResume(r.id)}
                  className="rounded px-1 text-xs text-[var(--app-faint)] opacity-0 hover:text-red-600 group-hover:opacity-100"
                >
                  ×
                </button>
              </div>
              {(r.children ?? []).map((c) => (
                <Link key={c.id} href={`/resumes/${c.id}`} className="app-nav-link ml-5 text-xs">
                  <span className="app-nav-glyph" aria-hidden="true">定</span>
                  <span className="truncate">{c.title}</span>
                </Link>
              ))}
            </div>
          ))
        )}
      </nav>

      <div className="mt-auto space-y-2 pt-6">
        <Link href="/jobs" className="app-nav-link">
          <span className="app-nav-glyph" aria-hidden="true">JD</span>
          <span>目标 JD 管理</span>
        </Link>
        <Link href="/settings" className="app-nav-link">
          <span className="app-nav-glyph" aria-hidden="true">设</span>
          <span>设置</span>
        </Link>
        <p className="app-sidebar-note">AI 改写必须经 diff 审阅与真实性校验后才写入简历。</p>
      </div>
    </aside>
  );
}
