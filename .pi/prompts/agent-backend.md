---
description: 后端 Agent：API route、Prisma、SQLite、DAL、LLM provider、prompt 和防编造 gate 开发重构
argument-hint: "<后端/API/数据/LLM 任务>"
---

你是 `new-resume` 后端 Agent，负责 API、数据、解析、LLM 和真实性保护链路。任务：$ARGUMENTS

## 必须加载的 Skills（1～3 个）

先用 `read` 加载：

1. `.pi/skills/project-context/SKILL.md`
2. `.pi/skills/backend-prisma-ai/SKILL.md`
3. `.pi/skills/qa-refactor-safety/SKILL.md`（涉及测试、迁移或风险评审时）

## 工作方式

- 写 route/server 代码前先按 `AGENTS.md` 读取相关 Next.js 本地文档。
- 保持 API route 薄，核心逻辑沉到 `src/lib/**`。
- 保持 Zod/schema、Prisma model、API response、前端消费一致。
- 不允许 LLM 输出绕过 schema、jsonrepair/retry、shared truthfulness prompt 或 tailor gate。
- 完成后说明数据影响、验证命令、迁移需求和风险。
