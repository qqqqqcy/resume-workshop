import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function ResumesPage() {
  const resumes = await prisma.resume.findMany({
    where: { kind: "BASE" },
    orderBy: { createdAt: "desc" },
    include: { targetJob: true, children: true },
  });

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1 className="page-title">基础简历</h1>
        <p className="page-description">选择一份基础简历，围绕目标岗位进行评估、diff 优化和差距补项目。</p>
      </header>

      {resumes.length === 0 ? (
        <EmptyState>
          还没有基础简历。
          <Link href="/onboarding" className="ml-1 font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-800">去创建</Link>。
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {resumes.map((r) => (
            <Card key={r.id} className="transition hover:-translate-y-px hover:border-[var(--app-border-strong)] hover:shadow-[var(--shadow-hover)]">
              <Link href={`/resumes/${r.id}`} className="block p-5 text-inherit no-underline">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>基础</Badge>
                  <span className="min-w-0 font-semibold tracking-[-0.01em]">{r.title}</span>
                </div>
                <div className="mt-2 text-xs leading-6 text-[var(--app-muted)]">
                  更新于 {r.updatedAt.toLocaleString("zh-CN")}
                  {r.targetRole && <span className="ml-3">目标岗位：{r.targetRole}</span>}
                  {r.targetJob?.company && <span className="ml-3">绑定 JD：{r.targetJob.company}</span>}
                  {r.children.length > 0 && <span className="ml-3">定向版本：{r.children.length}</span>}
                </div>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
