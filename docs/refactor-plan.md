# 简历工坊重构方案（v3）

> 状态：待实施 · 最后更新 2026-06-13  
> 本文为重构的唯一权威设计文档。实施前如有分歧，以本文为准；变更需同步更新本文「决策记录」。

## 1. 背景与目标

把现有「单次 LLM 结构化调用 + 自建 provider/key + BASE/TAILORED 分散流程」的简历工具，重构为以**基础简历 + 目标岗位 + 评估上下文**为中心的本地简历工作台：

- 侧边栏主区域只承载**基础简历**（可新增、删除）；目标 JD 管理与设置放在侧边栏底部操作区。
- 每份基础简历自带**目标岗位**，作为后续评估、优化、补项目的默认上下文。
- 进入简历后：基于 JSON Resume 展示**结构化预览 ↔ 纯 JSON**，本期不做模板渲染 / PDF 导出。
- 主操作 **【评估】**：可选目标 JD / 不选 JD / 自定义目标，产出**固定结构**评估结果。
- 评估后支持：
  1. **AI 优化**：指定范围（整份、某 section、某公司经历、某条 highlight 等），复用评估目标上下文 + 额外自定义目标；结果按 diff 展示，支持同意、拒绝、撤销。
  2. **根据差距补充项目**：默认生成只读项目建议；只有用户提供真实项目事实后，才允许整理为可写入简历的 project diff。
- 底层模型调用改为 **Pi SDK AgentSession**：多轮、有状态、可自定义领域工具 / skill。
- **删除旧 AI SDK 相关逻辑**：不再保留 `generateObjectSafe`、`ModelConfig`、`lib/llm/*`、`@ai-sdk/*`、`ai` 依赖。
- **本期不接 MCP**：Pi 核心没有内置 MCP；如未来需要，通过 Pi extension / package 单独引入。

核心架构原则：**换底座，不换大脑**。执行层换成 Pi SDK agent 会话；领域逻辑（真实性铁律、防编造闸门、确定性打分、关键词覆盖、路径寻址、schema）保留为纯函数，并通过受控 custom tools 暴露给 agent。

## 2. 决策记录（已拍板）

| # | 决策 | 结论 |
|---|---|---|
| D1 | 历史数据兼容 | **无需兼容**，可清库重建（`migrate reset`） |
| D2 | 目标 JD 与基础简历信息 | **均需落库**；评估时保存目标快照与简历快照 |
| D3 | JD 定向生成新简历 | **保留**，但并入统一优化引擎：范围=整份相关条目 + 目标=某 JD + 落点=另存为新简历 |
| D4 | 定向版本在侧边栏的位置 | **折叠在父基础简历下**；侧边栏主列表仍以基础简历为中心 |
| D5 | Pi 接入方式 | **使用 Pi SDK Spike**：`createAgentSession` + custom submit tools；不照搬 RPC manager 作为首选 |
| D6 | 模型 / 账号体系 | **全量改用 Pi**：`auth.json` / `models.json` / `settings.json`；删除自建 `ModelConfig`/provider/key |
| D7 | MCP | **本期不接 MCP**；未来如需要，通过 Pi extension/package 独立设计 |
| D8 | Agent 工具权限 | 业务会话默认禁用 `read/write/edit/bash` 等 coding tools，只开放领域 custom tools |
| D9 | 结构化输出 | 每个任务必须以 `submit_*` 工具收尾；工具参数再经 Zod 校验，不接受自由文本作为最终结果 |
| D10 | 评估上下文 | `Evaluation` 必须保存 `targetSnapshot`、`resumeSnapshot`、`resumeSnapshotHash`、`piSessionId/piSessionFile` |
| D11 | 撤销安全 | 每条 patch 保存 `beforeHash/afterHash`；撤销前校验当前内容仍等于 `afterHash` |
| D12 | 补项目边界 | 默认只读建议，永不直接写入简历；写入必须要求用户提供真实项目事实 |

默认：删基础简历**级联删**其定向版本和关联评估/优化/差距记录；删目标 JD 采用引用处 `SetNull` + 历史快照保真；整份优化用批量 prompt；撤销逐条回退；创作类任务走 agent，确定性数学/校验走本地纯函数。

## 3. 信息架构 / 侧边栏

侧边栏主区域只显示基础简历；目标 JD 和设置是底部操作入口，不作为主列表内容。

```text
简历工坊
├─ 基础简历                                      [+ 新增]
│   ├─ ▸ 基础简历 A · AI 产品经理                 → 详情
│   │      └─ 定向：某公司 · 某岗位                → 详情
│   └─ ▸ 基础简历 B · 后端工程师
│
└─ 底部操作区
   ├─ 目标 JD 管理                               → 抽屉/页面：新增、删除、查看关键词
   └─ 设置                                      → Pi 账号 / 模型 / Skill
```

规则：

- 基础简历项可展开，显示 `parentId` 指向它的定向版本。
- 删除基础简历 → 级联删除其定向版本、评估、优化记录、差距分析、关联 source documents。
- 删除定向简历 → 只删该派生版本及其关联记录，不影响父基础简历。
- 目标 JD 删除 → 删除 `Job` 行；`Resume.targetJobId`、`Evaluation.jobId`、`GapAnalysis.jobId` 置空，历史 target snapshot 保留。

## 4. 数据模型（清库重建）

> 命名调整：旧 `ScoreReport` 改为 `Evaluation`，更贴合新版「评估」语义。旧 `OptimizationRecord` 拆成 `OptimizationBatch` + `OptimizationRecord`。

```prisma
model Resume {
  id              String   @id @default(cuid())
  kind            String   // "BASE" | "TAILORED"
  title           String
  content         String   // JSON Resume 序列化；读写必须经 lib/resume/store.ts + resumeSchema
  targetRole      String?  // 基础简历默认目标岗位；定向版本继承 / 可覆盖
  targetRoleNotes String?
  targetJobId     String?  // 当前绑定 / 定向来源 JD

  parentId        String?
  parent          Resume?  @relation("lineage", fields: [parentId], references: [id], onDelete: Cascade)
  children        Resume[] @relation("lineage")

  targetJob       Job?     @relation("resumeTarget", fields: [targetJobId], references: [id], onDelete: SetNull)
  evaluations     Evaluation[]
  optimizationBatches OptimizationBatch[]
  optimizations   OptimizationRecord[]
  gapAnalyses     GapAnalysis[]
  sourceDocuments SourceDocument[]

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

model Job {
  id          String   @id @default(cuid())
  title       String?
  company     String?
  rawText     String
  keywords    String?  // JSON: {role, company, seniority, mustHave[], niceToHave[], keywords[]}
  resumes     Resume[] @relation("resumeTarget")
  evaluations Evaluation[]
  gapAnalyses GapAnalysis[]
  createdAt   DateTime @default(now())
}

model Evaluation {
  id                 String   @id @default(cuid())
  resumeId           String
  resume             Resume   @relation(fields: [resumeId], references: [id], onDelete: Cascade)
  jobId              String?
  job                Job?     @relation(fields: [jobId], references: [id], onDelete: SetNull)

  targetMode         String   // "DEFAULT_ROLE" | "JOB" | "CUSTOM" | "NONE"
  targetSnapshot     String   // JSON：评估时的目标岗位/JD/关键词快照
  resumeSnapshot     String   // JSON：评估时的简历快照，保证历史可复现
  resumeSnapshotHash String

  rubricVersion      String   @default("v2")
  totalScore         Int
  summary            String   @default("")
  result             String   // JSON：固定结构评估结果（dimensions/priorityIssues/gapItems/...）

  piSessionId        String?
  piSessionFile      String?
  createdAt          DateTime @default(now())

  optimizationBatches OptimizationBatch[]
  gapAnalyses         GapAnalysis[]
}

model OptimizationBatch {
  id                 String   @id @default(cuid())
  resumeId           String
  resume             Resume   @relation(fields: [resumeId], references: [id], onDelete: Cascade)
  evaluationId       String?
  evaluation         Evaluation? @relation(fields: [evaluationId], references: [id], onDelete: SetNull)

  scope              String   // canonical scope，如 "whole" / "section:work" / "entry:work[0]"
  customGoal         String?
  targetSnapshot     String?  // JSON：继承评估目标 + 本次自定义目标
  resumeSnapshotHash String
  status             String   @default("PENDING") // PENDING | PARTIAL | APPLIED | REJECTED | REVERTED

  piSessionId        String?
  piSessionFile      String?
  records            OptimizationRecord[]
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}

model OptimizationRecord {
  id           String   @id @default(cuid())
  batchId      String
  batch        OptimizationBatch @relation(fields: [batchId], references: [id], onDelete: Cascade)
  resumeId     String
  resume       Resume   @relation(fields: [resumeId], references: [id], onDelete: Cascade)

  entryPath    String   // canonical JSON Resume path，如 "work[0].highlights[2]"
  intent       String
  before       String   // JSON
  after        String   // JSON: { rewritten, rationale, reason? }
  beforeHash   String
  afterHash    String
  status       String   @default("PENDING") // PENDING | ACCEPTED | REJECTED | REVERTED | BLOCKED
  blockedReason String?

  createdAt    DateTime @default(now())
  appliedAt    DateTime?
  revertedAt   DateTime?
}

model GapAnalysis {
  id             String   @id @default(cuid())
  resumeId       String
  resume         Resume   @relation(fields: [resumeId], references: [id], onDelete: Cascade)
  evaluationId   String?
  evaluation     Evaluation? @relation(fields: [evaluationId], references: [id], onDelete: SetNull)
  jobId          String?
  job            Job?     @relation(fields: [jobId], references: [id], onDelete: SetNull)

  mode           String   @default("PROJECT_SUGGESTION") // PROJECT_SUGGESTION | REAL_PROJECT_DRAFT
  targetSnapshot String?  // JSON
  result         String   // JSON
  piSessionId    String?
  piSessionFile  String?
  createdAt      DateTime @default(now())
}

model SourceDocument {
  id            String   @id @default(cuid())
  resumeId      String?
  resume        Resume?  @relation(fields: [resumeId], references: [id], onDelete: Cascade)
  filename      String
  mimeType      String
  rawText       String
  extractedJson String?
  createdAt     DateTime @default(now())
}

// 删除旧 model ModelConfig：模型 / 账号 / key 全交给 Pi auth.json + models.json + settings.json
```

## 5. Pi SDK 运行时底座

### 5.1 SDK Spike（第一优先级）

在删除旧 AI SDK 前，先完成最小闭环 Spike；Spike 通过后，本期不保留双栈，立即删除旧 AI SDK 逻辑。

目标链路：

```text
Next API Route
  → createAgentSession({ customTools, no builtin coding tools })
  → prompt 评估任务
  → agent 调用 submit_evaluation 工具
  → submit tool 内部 TypeBox 参数校验 + 服务端 Zod 二次校验
  → 落 Evaluation
  → NDJSON/SSE 进度流驱动 StepTimeline
```

验收标准：

- agent 不通过自由文本返回最终评估；必须调用 `submit_evaluation`。
- submit 参数能被现有/新版 Zod schema 校验。
- API 能拿到 `piSessionId`、`piSessionFile` 并存入 Evaluation。
- 出错时能返回可重试错误，不污染数据库。
- 不开放 `read/write/edit/bash`。

### 5.2 SDK 选型

使用 Pi SDK，而不是优先照搬 RPC：

```ts
createAgentSession()
SessionManager.create()
AuthStorage.create()
ModelRegistry.create()
SettingsManager.create()
defineTool()
DefaultResourceLoader
```

理由：当前项目是 Node/Next 应用，SDK 能直接注入 custom tools、ResourceLoader、SessionManager，类型与进程控制更简单。RPC 子进程只作为备选方案（例如未来需要进程隔离或复用 pi-web 行为）。

### 5.3 会话策略

- 每次评估新建命名 Pi session，命名建议：`evaluate:<resumeTitle>:<timestamp>`。
- 优化默认复用 / fork 对应 Evaluation session，上下文包含评估结果、目标快照、范围、用户自定义目标。
- 补项目默认复用 Evaluation session，或在 Evaluation session 上分叉。
- 数据库存 `piSessionId` + `piSessionFile`，用于历史追溯、续聊、分叉。
- UI 不暴露通用聊天入口；用户看到的是业务进度、评估结果、diff、建议项目。

### 5.4 结构化输出契约

Pi agent 是对话 + 工具事件流，不保证自由文本 JSON 合法。因此每个业务任务定义一个**提交结果工具**，并强制 agent 调用它收尾。

| 任务 | 提交工具 | 服务端校验 |
|---|---|---|
| 评估 | `submit_evaluation(result)` | `evaluationResultSchema` |
| 优化 | `submit_diffs(diffs[])` | diff schema → `gateDiffs` / claim gate |
| 补项目 | `submit_gap(result)` | `gapResultSchema` |
| JD 解析 | `submit_jd_keywords(result)` | `jdKeywordsSchema` |
| 真实项目整理 | `submit_project_draft(patches[])` | project schema → gate |

实现注意：Pi SDK custom tool 参数定义使用 TypeBox；项目领域校验继续使用 Zod。提交工具内先接收参数，再用 Zod `safeParse` 二次校验，失败则返回 tool error，让 agent 在同一会话内修正后重交。

### 5.5 领域工具与权限

业务 AgentSession 默认禁用内置 coding tools，只开放领域 custom tools：

- `get_resume_snapshot(resumeId)`：返回当前简历 JSON、目标岗位、可用 scope 摘要。
- `compute_signals(resume)`：确定性信号（量化、结构、篇幅）。
- `keyword_coverage(keywords, resume)`：关键词覆盖率。
- `check_truthfulness(baseResume, diffs)`：运行防编造闸门与 claim gate。
- `submit_evaluation(result)`。
- `submit_diffs(diffs)`。
- `submit_gap(result)`。
- `submit_jd_keywords(result)`。

真实性铁律不能只依赖 skill 按需加载，应作为业务会话的系统提示 / 任务 prompt 常驻注入；同时保留 skill 形式便于版本化和复用。

### 5.6 Pi 设置能力

本期设置页接入：

- Pi auth 状态：读取 / 引导 `~/.pi/agent/auth.json`；OAuth 登录如 SDK API 不足，第一版可引导用户在终端执行 `pi /login`。
- Pi 模型：读取 `models.json` 和可用模型列表；可设置 `defaultProvider/defaultModel/defaultThinkingLevel`。
- Pi skills：展示当前发现的 skills；允许挂载项目内业务 skills。
- 不接 MCP。

安全要求：`auth.json`、`models.json` 可能含 key/token，API 返回必须打码，不在日志和 UI 明文展示。

## 6. 固定评估结构

评估结果是后续优化和补项目的上下文枢纽，不能只是分数。建议固定结构：

```ts
type EvaluationResult = {
  totalScore: number;
  summary: string;
  targetSummary: string;
  dimensions: Array<{
    key: "role_fit" | "impact" | "structure" | "keyword_coverage" | "truthfulness_risk";
    name: string;
    score: number;
    weight: number;
    evidence: string[];
    issues: string[];
    suggestions: string[];
  }>;
  priorityIssues: Array<{
    id: string;
    severity: "high" | "medium" | "low";
    scopePath?: string;      // canonical path，供优化范围预填
    problem: string;
    recommendation: string;
  }>;
  gapItems: Array<{
    skill: string;
    status: "missing" | "weak";
    evidence: string;
    suggestedProjectDirection?: string;
  }>;
  keywordCoverage?: {
    matched: string[];
    missing: string[];
    coverage: number;
  };
};
```

五维默认权重：

| key | 名称 | 权重 | 说明 |
|---|---|---:|---|
| `role_fit` | 岗位匹配度 | 25 | 与目标岗位/JD 的职责、经验、能力匹配 |
| `impact` | 成果量化与影响力 | 25 | 结果、指标、业务影响、行动动词 |
| `structure` | 结构与表达 | 20 | JSON Resume 完整性、层次、可读性 |
| `keyword_coverage` | 关键词覆盖 | 20 | JD/目标关键词命中，优先确定性计算 |
| `truthfulness_risk` | 真实性风险 | 10 | 是否存在过度包装、证据不足、事实冲突 |

## 7. Scope / Path 规范

底层只使用 JSON Resume canonical path；UI scope 是其上层别名。

| UI 范围 | canonical scope | 展开后的 path 示例 |
|---|---|---|
| 整份简历 | `whole` | `basics.summary`, `work[*].highlights[*]`, `projects[*]`, `skills[*]` |
| 工作经历 section | `section:work` | `work[0]`, `work[1]` |
| 某公司经历 | `entry:work[2]` | `work[2]` |
| 某条工作要点 | `highlight:work[2].highlights[1]` | `work[2].highlights[1]` |
| 项目 section | `section:projects` | `projects[0]`, `projects[1]` |
| 某项目 | `entry:projects[0]` | `projects[0]` |
| 个人简介 | `field:basics.summary` | `basics.summary` |

需要新增 `lib/resume/scope.ts`：

- `parseScope(scope): Scope`
- `expandScope(resume, scope): string[]`
- `labelForPath(resume, path): string`
- `schemaForPath(path): zod schema`

禁止使用旧的非标准写法如 `work[2].h[1]`。

## 8. 真实性与防编造

### 8.1 后置硬闸门

`gateDiffs` 保留并增强，所有优化类写入都必须经过：

- 单条优化
- 整份/section 批量优化
- JD 定向另存
- 真实项目整理写入

现有校验继续保留：

- 公司名集合不变。
- 工作经历数量不变。
- 项目数量默认不变，除非用户明确在「真实项目整理」流程中新增项目。
- 工作日期不变。
- path 必须存在或属于明确允许新增的位置。

### 8.2 Claim Diff Gate（新增）

新增更细的 claim gate，拦截潜在新增事实：

- 新增数字指标、百分比、金额、人数、规模。
- 新增技术名词、框架、语言、平台。
- 新增职级、职位头衔、职责深度词，如「主导」「负责人」「架构」等。
- 新增奖项、证书、学校、公司、项目名称。
- 删除关键事实导致含义变化。

策略：

- 从 before/source resume 中抽取事实 token 集合。
- 对 after 中新增 token 做差分。
- 对白名单同义词、格式化改写放行。
- 风险 diff 标记 `BLOCKED`，返回 `blockedReason`，不进入可应用列表。

### 8.3 Skill / Prompt 约束

真实性铁律作为：

1. 业务会话 system prompt 常驻内容。
2. Pi skill 文档，便于审计和版本管理。
3. 后置 gate 的确定性实现。

不能只靠 prompt 或 skill 防编造。

## 9. 核心流程

### 9.1 新增基础简历

```text
新增基础简历
  → 填 title / targetRole / targetRoleNotes
  → 可上传源材料
  → Pi SDK 抽取 JSON Resume / 或用户粘贴 JSON
  → 人工审阅
  → Resume(BASE) + SourceDocument(resumeId) 落库
```

### 9.2 评估

```text
进入基础简历
  → 点击【评估】
  → 选择目标：默认 targetRole / 目标 JD / 自定义 / 无 JD
  → 构造 targetSnapshot + resumeSnapshot
  → Pi SDK 会话
  → submit_evaluation
  → Zod 校验
  → Evaluation 落库
  → 页面展示固定 5 维、优先问题、差距项
```

### 9.3 AI 优化

```text
选择一次 Evaluation
  → 选择 scope
  → 输入 customGoal（可选）
  → expandScope 得到 path[]
  → Pi SDK 会话 / 复用评估会话
  → submit_diffs
  → schemaForPath 校验
  → gateDiffs + claim gate
  → OptimizationBatch + OptimizationRecord(PENDING/BLOCKED) 落库
  → diff 审阅
  → 用户逐条接受 / 拒绝
  → 可撤销已接受项
```

落点：

- `in-place`：写回当前基础简历 / 定向简历。
- `saveAsNew`：另存为新的 TAILORED 简历；JD 定向生成就是这个预设。

### 9.4 撤销

```text
用户撤销 record
  → 读取当前 path 内容
  → hash(current) 是否等于 afterHash
      是：setAtPath(before)，status=REVERTED
      否：提示内容已变化，拒绝自动撤销
```

### 9.5 根据差距补充项目

两种模式必须区分：

#### A. 项目建议模式（默认）

```text
Evaluation.gapItems
  → Pi SDK 生成 idealProjects
  → GapAnalysis(mode=PROJECT_SUGGESTION) 落库
  → UI 标注：努力方向，非简历内容，不可直接写入
```

#### B. 真实项目整理模式

```text
用户选择某 gap
  → 点击「我已有真实项目」
  → 填写项目事实材料：时间、背景、职责、技术、结果、证据
  → Pi SDK 整理为 projects[] patch
  → schema + gate 校验
  → diff 审阅
  → 用户确认后写入简历
```

没有用户提供事实材料，不允许把理想项目写入 Resume。

## 10. 路由与 API

| 端点 | 动作 | 说明 |
|---|---|---|
| `GET /api/pi/status` | 新增 | Pi auth/model/skill 就绪状态；敏感信息打码 |
| `GET/PATCH /api/pi/settings` | 新增 | 读写 Pi `settings.json` 中默认 provider/model/thinking |
| `GET/PATCH /api/pi/models-config` | 新增 | 读写 Pi `models.json`；API key 打码 |
| `GET /api/pi/models` | 新增 | `ModelRegistry.getAvailable()` 可用模型列表 |
| `GET /api/pi/skills` | 新增 | 已发现/挂载的 skills；不接 MCP |
| `GET /api/resumes` | 改 | 返回 BASE + children，用于侧边栏嵌套 |
| `POST /api/resumes` | 新增 | 新增基础简历，采集 targetRole |
| `GET/PATCH/DELETE /api/resumes/[id]` | 改 | 支持 targetRole/targetJobId；删除级联策略 |
| `GET/POST/DELETE /api/jobs` | 改 | 目标 JD 管理；POST 用 Pi SDK 抽关键词 |
| `POST /api/resumes/[id]/evaluate` | 新增 | 评估，流式进度，落 Evaluation |
| `GET /api/resumes/[id]/evaluations` | 新增 | 当前简历评估历史 |
| `GET /api/evaluations/[id]` | 新增 | 评估详情 |
| `POST /api/resumes/[id]/optimize` | 新增 | 统一优化引擎：scope + evaluationId + customGoal |
| `PATCH /api/optimization-records/[id]` | 新增 | 接受 / 拒绝单条 diff |
| `POST /api/optimization-records/[id]/undo` | 新增 | hash 校验后撤销 |
| `POST /api/optimization-batches/[id]/apply` | 新增 | 批量应用 / 另存为定向简历 |
| `POST /api/resumes/[id]/gap` | 改 | 基于 Evaluation 生成项目建议 / 真实项目草稿 |
| `GET /api/source-documents?resumeId=` | 可选 | 查看某简历来源材料，用于真实性核验 |

下线 / 合并：

- `/api/settings/*` → `/api/pi/*`
- `/api/optimize-entry/*` → `/api/resumes/[id]/optimize` + records apply/undo
- `/api/tailor/*` → 统一优化引擎 saveAsNew preset
- `/api/resumes/[id]/score` → `/api/resumes/[id]/evaluate`
- 顶级 `/gap` → 简历详情内评估后的「补项目」
- `/api/resumes/[id]/html`、`/pdf` 本期从 UI 移除；路由可删除或暂留隐藏，实施时二选一

进度协议：优先复用现有 `StepTimeline` 的 NDJSON 事件；Pi SDK 原始事件映射为业务 step/result/error，不直接把完整 agent 事件暴露给前端。

## 11. 页面与组件

| 文件 / 区域 | 动作 |
|---|---|
| `app/layout.tsx` → `components/Sidebar.tsx` | 动态侧边栏：主列表仅基础简历；定向版本折叠；底部目标 JD 管理 + 设置 |
| `app/resumes/[id]/page.tsx` | 重做：结构化预览 / 纯 JSON / targetRole 编辑 / Evaluation 列表 / 主操作 |
| 结构化预览组件 | 新增：按 JSON Resume section 渲染，不做模板样式 |
| 评估面板 | 新增：目标选择 → 流式评估 → 固定结构结果 |
| 统一优化面板 | 新增：scope 选择 + customGoal + diff 审阅 + 接受/拒绝/撤销 + saveAsNew |
| 补项目面板 | 新增：项目建议模式 + 真实项目整理模式 |
| 目标 JD 管理 | 新增底部入口：列表、新增、删除、关键词预览 |
| `app/settings/` | 重建：Pi auth 状态、models.json、default model、skills；不接 MCP |
| `app/onboarding/page.tsx` | 并入「新增基础简历」或改造为创建向导，采集 targetRole |
| `EntryOptimizeDrawer`、`tailor/TailorPanels` | 下线，能力并入统一优化面板 |
| `components/settings/*` | 下线，替换为 Pi 设置组件 |
| 模板预览 / PDF 导出 | 本期从 UI 移除 |

## 12. 落地顺序（小步可回归）

1. **Pi SDK 结构化输出 Spike**  
   验证 `createAgentSession` + custom `submit_evaluation` + 禁用 coding tools + 进度流 + session 持久化。

2. **删除旧 AI SDK 通道**  
   Spike 通过后删除 `ModelConfig`、`src/lib/llm/*`、`generateObjectSafe` 调用链、`@ai-sdk/*`、`ai`、`jsonrepair`；所有模型生成统一改走 Pi SDK submit tools。

3. **Schema 重建 + migrate reset**  
   引入多 BASE、`Evaluation`、`OptimizationBatch`、hash 字段、SourceDocument.resumeId；更新 seed/fixtures。

4. **领域工具与 schema**  
   `evaluationResultSchema`、scope/path 展开、claim gate、submit tools、Pi ResourceLoader/skills。

5. **侧边栏 / 信息架构**  
   主列表只显示基础简历，定向折叠；目标 JD 和设置置底。

6. **详情页重做**  
   结构化预览 / JSON / targetRole / Evaluation 历史；移除 iframe/PDF/主题入口。

7. **评估 v2**  
   目标选择、Pi SDK 会话、固定结构 Evaluation、target/resume snapshot。

8. **统一优化引擎**  
   scope 选择、batch diff、gate、接受/拒绝、in-place 写回。

9. **撤销与另存定向**  
   hash 安全撤销；saveAsNew 创建 TAILORED 并折叠在父简历下。

10. **补项目**  
    先做只读项目建议；再做真实项目事实 → project diff 写入。

11. **旧路由 / UI 清理**  
    删除旧页面、旧 API、旧组件、旧依赖，跑完整回归。

## 13. 风险与待核实项

- **🔴 Pi SDK 在 Next Route Handler 中的生命周期**：长请求、流式响应、session dispose、并发运行需 Spike 验证。
- **🔴 结构化输出可靠性**：submit tools 是关键；必须验证 agent 不走自由文本收尾。
- **🔴 Agent 自主性放大编造**：禁用 coding tools、常驻真实性 prompt、后置 gate 三者都不可省。
- **🔴 Pi OAuth 登录能力**：若 SDK 无法直接完成 Web 登录，第一版设置页需引导用户终端 `/login`，应用只读状态。
- **模型 / 账号文件安全**：`auth.json`、`models.json` 不得明文返回、日志打印或写入数据库。
- **上下文成本与延迟**：评估/整份优化可能慢；保留确定性打分为本地工具，减少 agent token。
- **Session 可追溯性**：`piSessionFile` 可能被用户删除，业务数据不能依赖 session 文件才能展示。
- **删除 JD 的历史一致性**：必须依赖 Evaluation.targetSnapshot 保留历史上下文。

## 14. 需下线 / 删除清单

- 表：`ModelConfig`、旧 `ScoreReport`（改名/替换为 `Evaluation`）。
- 目录 / 文件：
  - `src/lib/llm/*`
  - `src/app/api/settings/*`
  - `src/app/api/optimize-entry/*`
  - `src/app/api/tailor/*`
  - `src/app/resumes/[id]/score/page.tsx`
  - `src/app/resumes/[id]/tailor/page.tsx`
  - `src/app/gap/page.tsx`
  - `src/components/settings/*`
  - `src/components/tailor/*`
  - `src/components/EntryOptimizeDrawer.tsx`（能力并入统一优化面板）
- 依赖：`@ai-sdk/anthropic`、`@ai-sdk/openai`、`@ai-sdk/deepseek`、`@ai-sdk/openai-compatible`、`ai`、`jsonrepair`（确认无其他引用后移除）。
- 主题 / PDF：`lib/themes/*`、html/pdf 路由本期 UI 不再使用；可删除或保留隐藏，实施时明确。

## 15. 验证门槛

- Pure logic：scope/path、hash、claim gate、keyword coverage、rubric aggregation 必须有 Vitest。
- API/SDK：Pi SDK submit tool Spike 必须有最小集成验证或手动脚本。
- Prisma：`migrate reset` 后 seed 能创建至少两份 BASE、一份 JD、一条 Evaluation fixture。
- 手动 smoke：
  1. 新增基础简历。
  2. 设置 targetRole。
  3. 新增/删除 JD。
  4. 跑评估并看到固定结构。
  5. 基于评估生成 diff，接受一条。
  6. 撤销该条。
  7. 根据 gap 生成项目建议，确认没有写入 Resume。
