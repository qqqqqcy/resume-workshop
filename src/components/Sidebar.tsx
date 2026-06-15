"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DeleteAction } from "@/components/ui/delete-action";
import { EditAction } from "@/components/ui/edit-action";
import { Input } from "@/components/ui/input";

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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const load = useCallback(() => {
    fetch("/api/resumes")
      .then((r) => (r.ok ? r.json() : []))
      .then(setResumes)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startRename(item: ResumeItem) {
    setEditingId(item.id);
    setEditingTitle(item.title);
    setError("");
  }

  function cancelRename() {
    setEditingId(null);
    setEditingTitle("");
  }

  async function submitRename(id: string) {
    // 防重入：回车保存后输入框卸载会再触发一次 onBlur，此时已退出编辑态。
    if (editingId !== id) return;
    const title = editingTitle.trim();
    // 标题为空或未改动则直接退出编辑态，不发请求。
    const current = resumes.flatMap((r) => [r, ...(r.children ?? [])]).find((r) => r.id === id);
    if (!title || title === current?.title) {
      cancelRename();
      return;
    }
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "重命名失败");
      return;
    }
    cancelRename();
    load();
  }

  async function removeResume(id: string) {
    const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "删除失败");
      return;
    }
    load();
    if (pathname?.includes(id)) router.push("/resumes");
  }

  // 行内重命名输入框：回车保存、Esc 取消、失焦保存。
  const renameInput = (id: string) => (
    <Input
      autoFocus
      value={editingTitle}
      onChange={(e) => setEditingTitle(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") submitRename(id);
        else if (e.key === "Escape") cancelRename();
      }}
      onBlur={() => submitRename(id)}
      className="min-w-0 flex-1 px-2 py-1 text-xs"
      aria-label="编辑简历名称"
    />
  );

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
        <Button asChild variant="ghost" size="sm" className="px-2 py-1 text-xs">
          <Link href="/onboarding">+ 新增</Link>
        </Button>
      </div>

      {error && <Alert variant="destructive" className="mt-3 text-xs">{error}</Alert>}

      <nav className="app-nav mt-3">
        {resumes.length === 0 ? (
          <Link href="/onboarding" className="app-nav-link">
            <span className="app-nav-glyph" aria-hidden="true">建</span>
            <span>创建第一份基础简历</span>
          </Link>
        ) : (
          resumes.map((r) => (
            <div key={r.id} className="space-y-1">
              <div className="group relative flex items-center gap-1 pr-16">
                {editingId === r.id ? (
                  renameInput(r.id)
                ) : (
                  <>
                    <Link href={`/resumes/${r.id}`} className="app-nav-link flex-1">
                      <span className="app-nav-glyph" aria-hidden="true">基</span>
                      <span className="min-w-0 flex-1 truncate">
                        {r.title}
                        {r.targetRole && <span className="block truncate text-[10px] text-[var(--app-faint)]">{r.targetRole}</span>}
                      </span>
                    </Link>
                    <EditAction
                      label={`重命名 ${r.title}`}
                      onClick={() => startRename(r)}
                      className="right-8 top-1/2 h-6 w-6 -translate-y-1/2 text-xs"
                    />
                    <DeleteAction
                      label={`删除 ${r.title}`}
                      confirmMessage="确定删除该基础简历及其定向版本？"
                      onClick={() => removeResume(r.id)}
                      className="right-0 top-1/2 h-6 w-6 -translate-y-1/2 text-sm"
                    />
                  </>
                )}
              </div>
              {(r.children ?? []).map((c) => (
                <div key={c.id} className="group relative ml-5 flex items-center gap-1 pr-8">
                  {editingId === c.id ? (
                    renameInput(c.id)
                  ) : (
                    <>
                      <Link href={`/resumes/${c.id}`} className="app-nav-link flex-1 text-xs">
                        <span className="app-nav-glyph" aria-hidden="true">定</span>
                        <span className="truncate">{c.title}</span>
                      </Link>
                      <EditAction
                        label={`重命名 ${c.title}`}
                        onClick={() => startRename(c)}
                        className="right-0 top-1/2 h-6 w-6 -translate-y-1/2 text-xs"
                      />
                    </>
                  )}
                </div>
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
