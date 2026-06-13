import { getResumeWithContent } from "@/lib/resume/store";
import { renderResume } from "@/lib/themes/registry";

// 返回主题渲染后的纯 HTML（iframe 预览与 puppeteer 共用）
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const theme = searchParams.get("theme") ?? undefined;

  const found = await getResumeWithContent(id);
  if (!found) return new Response("简历不存在", { status: 404 });

  const html = renderResume(found.resume, theme);
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
