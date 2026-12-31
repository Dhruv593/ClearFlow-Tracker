# Clearflow — Project Documentation

> **Clearflow** is a full-stack, offline-capable personal finance tracker and budgeting app built with React 19, TypeScript, Tailwind CSS v4, Firebase (Google Sign-In + Firestore), Express/Vercel serverless routes, and Gemini AI (Chat assistant + unified live Voice Agent).

---

## Documentation Index

Each topic has its own detailed guide inside `docs/`:

| # | Document | What It Covers |
| --- | --- | --- |
| **01** | [File & Folder Structure](./01-file-folder-structure.md) | Complete annotated tree, layer responsibilities, boundaries, and where to add new code |
| **02** | [Product Requirements Document (PRD)](./02-product-requirements-document.md) | Vision, problem statement, personas, functional/non-functional requirements, flows & roadmap |
| **03** | [System Design & Architecture](./03-system-design.md) | System diagram, repository pattern, Firestore schema, security rules, HTTP/WS APIs & dual deployment |
| **04** | [Colors & Design Tokens](./04-colors-and-design-tokens.md) | Full Light/Dark hex tables, typography scale, radius/spacing, motion keyframes & print reset |
| **05** | [UI & UX Principles](./05-ui-principles.md) | Clarity, tabular numbers, zero-pill metadata, dual-theme parity, mobile ergonomics & trust rules |
| **06** | [Features Overview](./06-features-overview.md) | Complete catalog of every page, route, offline capability & Voice Agent command matrix |
| **07** | [Detailed Feature Implementation Notes](./07-feature-implementation-notes.md) | Engineering deep-dive (files, packages, flows, edge cases, guards) for all 11 features |
| **08** | [Tech Stack, Environment & Deployment](./08-tech-stack.md) | Exact `package.json` versions, `.env.example` reference, npm scripts & Node/Vercel checklists |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (copy .env.example → .env and add keys)
#    Required for Chat & Voice: GEMINI_API_KEY
#    Optional model overrides: GEMINI_MODEL, GEMINI_LIVE_MODEL
#    Required on external hosts: VITE_FIREBASE_*

# 3. Start full-stack dev server on port 3000 (Express + Vite + Live Voice WS)
npm run dev

# 4. Type-check & build for production
npm run lint
npm run build
```

---

## Key Architecture Rules

- **Strict owner-only data:** Every Firestore collection is protected by `firestore.rules` synchronized with `firebase-blueprint.json` and `src/domain/validation.ts`.
- **Single Voice Agent hub:** All live voice actions (English, ગુજરાતી, हिन्दी, Auto) live inside `OverviewVoiceHub.tsx` on the Overview page — no duplicate mic bars across other pages, no recording uploads, and confirmation required before every database write.
- **Dual hosting:** `server/` holds shared API handlers reused by both Express (`server.ts`, with WebSocket live transcription) and Vercel serverless (`api/*.ts`, with automatic live browser `SpeechRecognition` fallback).
- **Protected Overview quick actions:** Desktop `Expense / Income` and mobile `Add expense / Add income` buttons remain consistently accessible at the top of Overview.
