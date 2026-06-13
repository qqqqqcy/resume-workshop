---
name: qa-refactor-safety
description: QA and refactor-safety workflow for new-resume, covering Vitest strategy, deterministic regression checks, Next.js validation, schema/path/keyword/scoring/tailor tests, manual smoke tests, and risk-based release gates. Use for testing, code review, and safe refactoring.
---

# QA Refactor Safety Skill

Use this after `project-context` for tests, reviews, and refactor validation.

## Test Surfaces

Existing tests cover:

- `src/lib/resume/schema.test.ts`
- `src/lib/resume/path.test.ts`
- `src/lib/matching/keywords.test.ts`
- `src/lib/scoring/rubric.test.ts`
- `src/lib/tailor/coverage.test.ts`

Prioritize new tests around pure functions in `src/lib/**`. Keep route/UI tests lightweight unless tooling is intentionally expanded.

## Required Reading Before Next Test Changes

If changing Next.js testing setup or route/UI behavior, read:

- `node_modules/next/dist/docs/01-app/02-guides/testing/vitest.md`
- plus any relevant App Router docs for the changed surface.

## QA Principles

- Test deterministic guardrails before LLM creativity.
- Do not call remote LLM providers in unit tests; mock or isolate provider calls.
- Use fixtures from `fixtures/` or minimal inline JSON that does not expose real private data.
- Add regression tests before refactoring fragile path/schema/tailor logic.
- Validate both success and failure paths, especially anti-fabrication gates.
- Keep tests fast enough for `npm test` as the default local gate.

## Review Checklist

- Does the change preserve resume truthfulness and auditability?
- Are schemas, prompts, DAL, and API responses still aligned?
- Are edge cases covered: empty resume sections, CJK/English keywords, malformed JSON, missing model config, failed provider call, invalid JD, rejected tailor diff?
- Are secrets excluded from logs and errors?
- Does the UI expose clear error states rather than silent failures?

## Standard Gates

- Always run `npm test` after changes to `src/lib/**` tests or pure logic.
- Run `npm run lint` after TypeScript/React/API edits.
- Run `npm run build` for route, config, server/client boundary, Prisma, or deployment-impacting changes.
- Summarize what was tested and what remains untested.
