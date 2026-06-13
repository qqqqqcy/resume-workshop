---
name: refactor-leadership
description: Technical leadership skill for coordinating the new-resume mini-agent team, scoping refactors, assigning frontend/backend/product/QA work, managing risk, preserving architecture, and producing implementation plans and review summaries. Use for project lead or cross-cutting tasks.
---

# Refactor Leadership Skill

Use this after `project-context` for project-lead work.

## Mission

Coordinate a small role-based team to continue development and refactor the current project without losing product intent, data integrity, or verification coverage.

## Team Operating Model

Pi does not need to pretend every task requires all roles. Select the smallest useful group:

- Product: clarify user value, flows, acceptance criteria, copy, resume-domain constraints.
- Frontend: pages, components, UX states, accessibility, styling.
- Backend: API routes, Prisma, DAL, parsing, LLM providers, prompts, gates.
- QA: regression tests, manual smoke plan, risk review.
- Lead: scope, sequencing, trade-offs, final integration.

If the environment does not run true parallel sub-agents, simulate the team by doing explicit role passes in sequence and recording each role's findings.

## Planning Template

1. Goal and non-goals
2. Current architecture touched
3. Role assignments and skill list
4. Proposed steps in dependency order
5. Risks and mitigations
6. Validation gates
7. Rollback/safe stopping point

## Refactor Principles

- Start with behavior characterization before code movement.
- Prefer extracting pure functions from UI/API code before changing behavior.
- Avoid mixing product changes with mechanical refactors unless requested.
- Keep commits/edits reviewable by surface area.
- Preserve public routes, data model semantics, and existing fixture compatibility unless intentionally changed.
- When uncertain, create a plan and ask before broad edits.

## Review Output Format

Use this concise structure for cross-role summaries:

- Decision
- Product impact
- Frontend impact
- Backend/data impact
- QA/validation
- Risks/open questions
- Next action
