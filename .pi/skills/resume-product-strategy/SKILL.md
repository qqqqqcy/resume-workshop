---
name: resume-product-strategy
description: Product strategy skill for new-resume, covering resume-workshop user journeys, JD tailoring, scoring rubrics, gap analysis, PM resume best practices, acceptance criteria, UX copy, and truthful AI-assisted resume optimization. Use for product, requirements, and domain review tasks.
---

# Resume Product Strategy Skill

Use this after `project-context` for product and domain decisions.

## Product North Star

Build a local-first, truthful resume workshop that helps a single user transform source materials into verifiable JSON Resume data, evaluate quality, tailor to a JD, and export polished resumes without fabricating facts.

## Core User Journeys

1. Configure an LLM model in `/settings` and test connectivity.
2. Import source documents in `/onboarding` and merge them into a base JSON Resume.
3. Browse resumes in `/resumes`, inspect detail pages, preview themes, edit JSON, and export PDF.
4. Run holistic scoring with evidence and suggestions.
5. Paste a JD for tailored optimization; accept/reject diffs and create a new TAILORED resume.
6. Optimize a single entry with user intent and audit trail.
7. Run gap analysis for a JD or target role; keep ideal projects as guidance only, never as resume facts.

## Product Guardrails

- Truth beats conversion. Do not optimize by inventing facts.
- Every AI rewrite must be explainable as a transformation of existing source content.
- Gaps and ideal projects are learning plans, not resume content.
- Keep controls explicit: review, diff, accept/reject, and lineage should be visible to the user.
- Local single-user simplicity is a feature; avoid enterprise/user-management scope creep.

## Requirement Template

For a feature/refactor, produce:

- Problem statement
- Target user and scenario
- In-scope / out-of-scope
- UX flow and state list
- Data touched and privacy considerations
- Acceptance criteria
- Edge cases and failure states
- Validation plan

## Resume Quality Heuristics

- Prefer quantified impact, action verbs, concise bullets, clear section order, and JD keyword coverage.
- Preserve JSON Resume compatibility while allowing existing Chinese-specific extensions such as `birthDate`/`gender` only where supported by schema.
- For PM-oriented resume review or JD-specific tailoring, optionally load the user-level skills `review-resume` and `tailored-resume-generator` if available in the current Pi environment.

## Decision Bias

- Improve the user's review/control loop before adding automation.
- Prefer deterministic checks when possible; use LLMs for synthesis, rewrite, and judgment only behind schemas/gates.
- Keep copy direct, calm, and transparent about limitations.
