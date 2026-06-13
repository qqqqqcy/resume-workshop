// 把 fixture 简历注入为 BASE 简历，使本地可跳过导入流程体验新版评估/优化
// 运行：npm run db:seed
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const count = await prisma.resume.count({ where: { kind: "BASE" } });
  if (count > 0) {
    console.log(`已存在 ${count} 份 BASE 简历，跳过 seed`);
    return;
  }
  const content = readFileSync(path.resolve(__dirname, "../fixtures/jsonresume.sample.json"), "utf8");
  const base = await prisma.resume.create({
    data: {
      kind: "BASE",
      title: "基础简历 · 示例",
      targetRole: "前端开发工程师",
      content,
    },
  });
  const jd = await prisma.job.create({
    data: {
      company: "示例公司",
      title: "前端开发工程师",
      rawText: readFileSync(path.resolve(__dirname, "../fixtures/sample-jd.md"), "utf8"),
      keywords: JSON.stringify({
        role: "前端开发工程师",
        company: "示例公司",
        seniority: "",
        roleType: "engineering",
        mustHave: ["React", "Next.js", "TypeScript"],
        niceToHave: ["Node.js", "组件库"],
        keywords: ["前端", "React", "TypeScript", "工程化"],
      }),
    },
  });
  await prisma.resume.update({ where: { id: base.id }, data: { targetJobId: jd.id } });
  console.log(`已创建示例 BASE 简历：${base.id}`);
}

main().finally(() => prisma.$disconnect());
