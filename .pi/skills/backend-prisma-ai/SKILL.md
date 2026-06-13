---
name: backend-prisma-ai
description: Backend workflow for new-resume API route handlers, Prisma SQLite data model, resume DAL, file parsing, Vercel AI SDK providers, structured LLM output, prompt contracts, and anti-fabrication gates. Use for backend/API/database/LLM refactors in this repository.
---

# Backend Prisma AI Skill

Use this after `project-context` for backend, database, parser, and LLM work.

## Scope

Owns implementation in:

- `src/app/api/*/route.ts`
- `prisma/schema.prisma` and `prisma/seed.ts`
- `src/lib/db.ts`
- `src/lib/resume/*`
- `src/lib/llm/*`
- `src/lib/parsing/*`
- `src/lib/prompts/*`
- `src/lib/scoring/*`, `src/lib/matching/*`, `src/lib/tailor/*`

## Required Reading Before Code

Read relevant local Next.js docs before touching route handlers or server behavior:

- Route handlers: `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`
- Fetching data: `node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md`
- Mutating data: `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md`
- Environment variables: `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`
- Data security: `node_modules/next/dist/docs/01-app/02-guides/data-security.md`

Read the complete relevant file(s), not snippets.

## Backend Principles

- Keep API routes thin: parse input, call typed library functions, return structured responses.
- Keep domain logic in `src/lib/**` so it is unit-testable.
- Validate input/output with Zod or existing schema helpers.
- Preserve `generateObjectSafe` recovery behavior for structured LLM calls.
- Keep provider handling centralized in `src/lib/llm/provider.ts`.
- Do not let LLM output bypass `src/lib/tailor/gate.ts` or shared truthfulness prompts.
- Keep database access through DAL-style helpers where possible; avoid scattering raw Prisma calls.
- Treat SQLite and local single-user assumptions explicitly; do not introduce multi-user/auth complexity without a product decision.

## Prisma Rules

- Schema changes require intentional migrations and seed/test updates.
- Keep `Resume.kind` lineage semantics: one BASE resume, TAILORED resumes point to parent/job.
- Preserve auditability: `SourceDocument.rawText`, `OptimizationRecord`, `ScoreReport`, and `GapAnalysis` support truth verification.

## Validation Checklist

- Add/adjust Vitest tests for pure logic.
- Run `npm test` for library changes.
- Run `npm run lint` for TypeScript/API changes.
- Run `npm run build` when route handlers, Next runtime, Prisma client generation, or config may be affected.
