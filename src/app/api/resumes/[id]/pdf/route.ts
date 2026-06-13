import puppeteer, { type Browser } from "puppeteer";
import { getResumeWithContent } from "@/lib/resume/store";
import { renderResume } from "@/lib/themes/registry";

export const maxDuration = 120;

// 懒加载并复用 browser 实例
let browserPromise: Promise<Browser> | null = null;
function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = puppeteer.launch({ headless: true });
  }
  return browserPromise;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const theme = searchParams.get("theme") ?? undefined;

  const found = await getResumeWithContent(id);
  if (!found) return new Response("简历不存在", { status: 404 });

  const html = renderResume(found.resume, theme);

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    // setContent 而非 URL 导航：避开 dev server/HMR 干扰，主题 CSS 全部内联无外部依赖
    await page.setContent(html, { waitUntil: "load" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "10mm", bottom: "10mm", left: "10mm", right: "10mm" },
    });
    const filename = encodeURIComponent(`${found.row.title}.pdf`);
    return new Response(Buffer.from(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename*=UTF-8''${filename}`,
      },
    });
  } finally {
    await page.close();
  }
}
