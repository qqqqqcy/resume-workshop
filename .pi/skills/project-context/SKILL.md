---
name: project-context
description: Loads repo-specific context for new-resume, a local single-user Next.js 16 + React 19 resume workshop using Prisma SQLite, Vercel AI SDK, JSON Resume, parsing, scoring, JD tailoring, and authenticity guardrails. Use before any development, debugging, refactor, product, or QA task in this repository.
---

# Project Context Skill

Use this skill first for any work in this repository. It gives every role the same baseline so follow-up development and refactors stay consistent.

## Repository Snapshot

- Product: 本地单用户「简历工坊」：简历导入、JSON Resume 存储、考核、JD 定向优化、单条优化、差距分析、PDF 导出。
- Stack: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Prisma 6 + SQLite, Vercel AI SDK, Vitest.
- Key scripts: `npm run dev`, `npm run lint`, `npm test`, `npm run build`, `npm run db:seed`.
- Data: `data/app.db` and `.env` may contain secrets/API keys; never print, commit, or copy them into outputs.

## Key Paths

- `src/app/`: pages and route handlers.
- `src/app/api/*/route.ts`: local API surface.
- `src/components/`: interactive UI components.
- `src/lib/resume/`: JSON Resume schema, path addressing, DAL.
- `src/lib/llm/`: model provider and structured generation wrapper.
- `src/lib/prompts/`: LLM prompt contracts and truthfulness rules.
- `src/lib/scoring/`, `src/lib/matching/`, `src/lib/tailor/`: deterministic scoring, keyword matching, JD tailoring gate.
- `src/lib/themes/`: vendored resume HTML renderers.
- `prisma/schema.prisma`: SQLite data model.
- `fixtures/`: sample resume and JD.

## Non-Negotiable Rules

1. Follow `AGENTS.md`: this project uses a Next.js version with breaking changes. Before writing any Next.js code, read the relevant guide in `node_modules/next/dist/docs/` completely and cite the path in your notes.
2. Preserve the authenticity rule: never add employers, titles, dates, metrics, technologies, or claims that are not supported by source resume/JD data.
3. Keep `src/lib/prompts/shared.ts` and `src/lib/tailor/gate.ts` protections intact or stronger.
4. Validate all LLM-facing JSON through existing schemas/repair/retry pathways; avoid trusting raw model output.
5. Prefer narrow, reversible refactors over broad rewrites.
6. Do not expose `.env`, `data/app.db`, API keys, or raw private resume content in logs or summaries.

## Standard Startup Checklist

1. Read `README.md`, `package.json`, `prisma/schema.prisma`, and the files directly touched by the task.
2. Use `rg`/`find` to map call sites before changing shared library code.
3. If the task touches Next.js APIs, read the relevant Next docs under `node_modules/next/dist/docs/` first.
4. Identify impacted surfaces: UI, API, database, LLM prompt, parser, scoring, tailoring gate, export theme, tests.
5. Define a small done condition and validation plan before editing.

## Validation Matrix

- Pure utilities/schema/path/keyword/scoring/tailor changes: `npm test`.
- TypeScript, UI, route handler, or config changes: `npm run lint`; use `npm run build` when routing/config/runtime behavior may be affected.
- Prisma schema changes: create/apply migration intentionally, update seed/tests as needed, then run tests.
- LLM prompt behavior changes: add deterministic guards or snapshot-like assertions where possible; do not call paid/remote models in tests unless explicitly requested.
