# 简历工坊（new-resume）

本地单用户的简历评估 / diff 优化 / 差距补项目工作台。以 JSON Resume 为唯一简历数据承载，Next.js 全栈 + SQLite + Prisma + Pi SDK AgentSession。

## 快速开始

> 本次重构不兼容旧数据库。已有 `data/app.db` 请先备份；开发环境推荐重置。

```bash
npm install
npx prisma migrate reset
npm run db:seed      # 可选：注入 fixtures 示例简历/JD
npm run dev
```

打开 http://localhost:3000：

1. **设置**（/settings）：检查 Pi 账号、可用模型、默认模型、skills。账号/Key 由 Pi 的 `~/.pi/agent/auth.json`、`models.json`、`settings.json` 管理。
2. **基础简历**：侧边栏主区域只展示基础简历，可新增/删除；定向版本折叠在父简历下。
3. **目标 JD**（/jobs）：侧边栏底部入口，新增/删除 JD，保存时由 Pi Agent 抽取关键词。
4. **简历详情**：结构化预览 / 纯 JSON；设置目标岗位；运行评估；基于评估做 diff 优化或补项目建议。

## 核心功能

| 功能 | 入口 | 说明 |
|---|---|---|
| 基础简历管理 | 侧边栏 / /resumes | 多份 BASE 简历，每份有 targetRole 作为默认上下文 |
| 目标 JD 管理 | /jobs | JD 全局管理，抽取关键词用于评估和定向优化 |
| 固定结构评估 | 简历详情 → 评估 | 使用 Pi SDK AgentSession + submit_evaluation 工具，落 Evaluation 快照 |
| AI diff 优化 | 简历详情 → AI 优化 | 指定 scope，复用 Evaluation 上下文，生成 OptimizationBatch/Record，支持同意/拒绝/撤销 |
| 差距补项目 | 简历详情 → 根据差距补项目 | 默认只生成努力方向建议，不直接写入简历 |

## 真实性铁律

所有写入简历的 AI 改写必须经过 diff 审阅与确定性闸门：

- 不得新增雇主、职位、日期、数字指标、技术名词、奖项、证书或原文不支持的职责深度。
- `src/lib/tailor/gate.ts` 校验公司/日期/条目数量等硬事实锚点。
- `src/lib/optimization/claimGate.ts` 拦截新增数字、技术名词、职责深度等高风险 claim。
- 补项目默认只作为努力方向；只有用户提供真实项目事实后，才应整理为 project diff。

## 架构速览

```
src/lib/
├── pi/structured.ts       # Pi SDK AgentSession + submit_* 结构化工具入口
├── evaluation/schema.ts   # 固定评估结果 schema
├── optimization/          # diff schema + claim gate
├── resume/                # JSON Resume schema/store/path/scope/hash
├── matching/keywords.ts   # CJK 感知关键词覆盖率
├── scoring/               # 确定性信号 + rubric 工具
├── tailor/gate.ts         # 防编造闸门
├── prompts/               # extract / merge / evaluate / optimize / gap / truthfulness
└── themes/                # 本期 UI 不使用，保留待后续模板能力
```

数据模型：`Resume`（BASE/TAILORED + lineage + targetRole）、`Job`、`Evaluation`、`OptimizationBatch`、`OptimizationRecord`、`GapAnalysis`、`SourceDocument`。

## 常用命令

```bash
npm run lint
npm test
npm run build
npm run db:seed
```

## 注意

- `data/app.db`、`.env`、`~/.pi/agent/auth.json`、`models.json` 可能包含敏感信息，请勿提交或打印明文。
- 本期不接 MCP；未来如需 MCP，应通过 Pi extension/package 独立设计。
- `npm run build` 已将 `@earendil-works/pi-coding-agent` 标记为 `serverExternalPackages`，避免 Turbopack 打包 Pi SDK 的动态模块。
