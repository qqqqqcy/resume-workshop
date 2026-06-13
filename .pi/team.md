# new-resume 小团队

这是为当前项目创建的项目级 Agent 团队配置。Pi 没有强制内置 sub-agent 运行时；这里用项目 prompt templates + project skills 实现可复用的分角色工作流。

## 使用方式

在 Pi 中 `/reload` 或重启后可用：

- `/team <目标>`：由总负责人召集团队并编排角色。
- `/agent-lead <目标>`：项目总负责人。
- `/agent-product <需求/问题/JD/用户场景>`：产品角色。
- `/agent-frontend <前端任务/页面/组件>`：前端角色。
- `/agent-backend <后端/API/数据/LLM 任务>`：后端角色。
- `/agent-qa <测试/审查/风险对象>`：测试角色。

如果 Pi 提示是否信任项目，请先确认 `.pi/` 内容后使用 `/trust`，再 `/reload` 或重启。

## Agent 与默认 Skills

| Agent | 主要职责 | 默认加载的 1～3 个 skill |
|---|---|---|
| 项目总负责人 `/agent-lead` | 任务拆解、技术决策、角色协调、风险控制、最终整合 | `project-context`, `refactor-leadership`, `qa-refactor-safety` |
| 产品 `/agent-product` | 需求定义、用户旅程、验收标准、真实性边界、UX 文案 | `project-context`, `resume-product-strategy`, 可选 `review-resume` / `tailored-resume-generator` |
| 前端 `/agent-frontend` | Next.js 页面、React 组件、UI 状态、可访问性、样式重构 | `project-context`, `frontend-nextjs-ui`, `qa-refactor-safety` |
| 后端 `/agent-backend` | API route、Prisma/SQLite、DAL、解析、LLM provider、prompt、gate | `project-context`, `backend-prisma-ai`, `qa-refactor-safety` |
| 测试 `/agent-qa` | Vitest、回归、手工 smoke、代码审查、重构安全 | `project-context`, `qa-refactor-safety`, `frontend-nextjs-ui` 或 `backend-prisma-ai` |

## 工作原则

1. 每个 Agent 开始前只加载最相关的 1～3 个 skill，避免上下文膨胀。
2. 所有代码变更都遵守 `AGENTS.md`：涉及 Next.js 时先读 `node_modules/next/dist/docs/` 对应文档。
3. 简历真实性规则优先级最高：不得编造雇主、职位、日期、指标、技术栈或其他事实。
4. 产品/前端/后端/测试的输出要能被总负责人整合成明确计划、变更和验证结果。
5. 大重构先做角色评审和风险拆解，再小步实施。
