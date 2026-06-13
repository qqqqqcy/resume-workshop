---
name: frontend-nextjs-ui
description: Frontend workflow for new-resume Next.js App Router pages, React components, Tailwind CSS, resume preview/export UI, settings/onboarding flows, accessibility, loading/error states, and UI refactors. Use for client-facing development or frontend review in this repository.
---

# Frontend Next.js UI Skill

Use this after `project-context` for frontend work.

## Scope

Owns user-facing implementation in:

- `src/app/**/page.tsx` and `src/app/layout.tsx`
- `src/components/*.tsx`
- `src/app/globals.css`
- resume preview/export interactions and theme selection UI
- onboarding, settings, resumes, gap analysis flows

## Required Reading Before Code

Because this repo uses Next.js 16, read the relevant local docs before editing. Common starting points:

- Pages/layouts/project structure: `node_modules/next/dist/docs/01-app/01-getting-started/03-layouts-and-pages.md`
- Server vs client components: `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`
- CSS: `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`
- Navigation: `node_modules/next/dist/docs/01-app/01-getting-started/04-linking-and-navigating.md`
- Forms/data mutation if relevant: `node_modules/next/dist/docs/01-app/02-guides/forms.md`

Read the complete relevant file(s), not snippets.

## Frontend Principles

- Keep server/client boundaries explicit. Add `"use client"` only when state, effects, browser APIs, or event handlers are required.
- Never expose provider API keys or raw secrets to client components.
- Use typed props and local helpers instead of duplicating ad-hoc JSON parsing in components.
- Prefer semantic HTML, keyboard-accessible controls, clear focus states, and readable Chinese/English mixed text.
- Provide loading, empty, error, and success states for every async UI path.
- Keep styling consistent with existing CSS/Tailwind conventions; avoid large global CSS rewrites.
- Preserve resume authenticity messaging in optimization and tailoring flows.

## Refactor Checklist

1. Map data dependencies: which API route or server component provides the data?
2. Split only when it reduces cognitive load: presentational component, stateful client component, pure formatter.
3. Avoid changing visible copy or workflow semantics unless product requirements ask for it.
4. Validate interactions manually when feasible: onboarding upload, settings test connection, resume detail actions, JD tailoring, gap analysis.
5. Run `npm run lint`; run `npm run build` for routing/server-client boundary changes.
