# 01 — File & Folder Structure

> Back to [Documentation Index](./README.md)

This document maps every directory and file in **Clearflow**, explains its exact responsibility, describes the architectural boundaries between layers, and shows where to place new code as the project grows.

---

## Complete Directory Tree

```text
clearflow/
├── docs/                                  # Modular project documentation
│   ├── README.md                          # Documentation index & quick-start guide
│   ├── 01-file-folder-structure.md        # Repository map & layer boundaries (this file)
│   ├── 02-product-requirements-document.md # Full PRD, personas, requirements & flows
│   ├── 03-system-design.md                # Architecture, DB schema, APIs, WS & security
│   ├── 04-colors-and-design-tokens.md     # Light/dark palettes, typography, motion & print
│   ├── 05-ui-principles.md                # UX rules, mobile ergonomics & accessibility
│   ├── 06-features-overview.md            # Feature catalog & capability matrix
│   ├── 07-feature-implementation-notes.md # Engineering deep-dive for every feature
│   └── 08-tech-stack.md                   # Dependencies, env vars, scripts & deployment
│
├── api/                                   # Vercel serverless API wrappers
│   ├── finance-chat.ts                    # POST /api/finance-chat (streaming NDJSON AI Q&A)
│   └── parse-voice-entry.ts               # POST /api/parse-voice-entry (voice intent router)
│
├── server/                                # Shared Node.js backend logic (Express + Vercel)
│   ├── financeChatHandler.ts              # Shared auth, rate limits, Gemini client, Ask AI stream
│   ├── parseVoiceEntryHandler.ts          # 6-intent voice router + anti-mismatch category guard
│   └── liveTranscribeWs.ts                # WebSocket bridge to Gemini Live API (v1beta)
│
├── server.ts                              # Express HTTP + WS server (dev Vite + prod static)
│
├── public/                                # Static assets & PWA icons copied verbatim to dist/
│   ├── icon.svg                           # Vector app icon
│   ├── apple-touch-icon.png               # iOS home-screen touch icon
│   ├── pwa-192x192.png                    # Standard PWA icon (192x192)
│   ├── pwa-512x512.png                    # Standard PWA icon (512x512)
│   └── pwa-maskable-512x512.png           # Maskable Android adaptive icon (512x512)
│
├── src/
│   ├── main.tsx                           # React root mount + PWA service worker registration
│   ├── App.tsx                            # Root providers, hash router, auth gate & shell
│   ├── index.css                          # Tailwind v4 @theme tokens, dark mode, print & motion CSS
│   │
│   ├── config/
│   │   └── firebase.ts                    # Firebase App, Auth, GoogleAuthProvider & Firestore init
│   │
│   ├── types/
│   │   └── finance.ts                     # Shared TypeScript interfaces, unions & route names
│   │
│   ├── domain/
│   │   ├── repositories.ts                # Provider-agnostic Auth & Finance repository contracts
│   │   └── validation.ts                  # Shared sanitizers & validators (synced with rules)
│   │
│   ├── data/
│   │   └── seedData.ts                    # Income sources, starter categories, landing previews
│   │
│   ├── services/
│   │   ├── backend.ts                     # Active repository wiring (Firebase adapters)
│   │   ├── firestoreErrors.ts             # Safe, PII-free Firestore error message formatter
│   │   └── firebase/
│   │       ├── firebaseAuthAdapter.ts     # Google Sign-In, sign-out, re-auth, account deletion
│   │       └── firebaseFinanceAdapters.ts # Real-time listeners, CRUD, paginated backup & wipe
│   │
│   ├── context/
│   │   ├── FinanceContext.tsx             # Global auth, profile, month, tx, categories & bills
│   │   ├── NotificationContext.tsx        # Floating notch alerts with optional Undo callback
│   │   └── ThemeContext.tsx               # Light / Dark / System mode + meta theme-color sync
│   │
│   ├── hooks/
│   │   ├── useLiveVoice.ts                # Live 16kHz PCM WS + SpeechRecognition + 5s silence
│   │   ├── useInView.ts                   # IntersectionObserver reveal trigger for HomePage
│   │   ├── useOnlineStatus.ts             # Real-time navigator online/offline state hook
│   │   └── usePWAInstall.ts               # beforeinstallprompt capture & install helper
│   │
│   ├── utils/
│   │   ├── format.ts                      # Currency, date, month keys, daily series, safe-to-spend
│   │   ├── financeRag.ts                  # Client-side multi-month RAG context builder
│   │   ├── statement.ts                   # RFC-4180 CSV generator with formula escaping
│   │   └── statementPdf.ts                # Vector PDF monthly statement builder (jsPDF)
│   │
│   ├── components/
│   │   ├── AppShell.tsx                   # Desktop sidebar, mobile top/bottom nav, theme & shortcuts
│   │   ├── BrandMark.tsx                  # Reusable Clearflow icon mark & wordmark
│   │   ├── BudgetModals.tsx               # Add category modal & edit monthly budget limit modal
│   │   ├── BudgetProgressRow.tsx          # Category spending bar with near/over-limit labels
│   │   ├── CategoryIcon.tsx               # Lucide icon mapper for allowed icon enum values
│   │   ├── ConfirmActionModal.tsx         # Accessible destructive modal requiring typed "DELETE"
│   │   ├── DailySpendingChart.tsx         # Interactive 7d / Month bar chart with average line
│   │   ├── ErrorBoundary.tsx              # Top-level React error boundary recovery UI
│   │   ├── NotchAlert.tsx                 # Dynamic notch toast with timer progress bar & Undo
│   │   ├── OfflineIndicator.tsx           # Subtle connectivity banner shown when offline
│   │   ├── OverviewVoiceHub.tsx           # Unified live Voice Agent sheet (mounted on Overview only)
│   │   ├── PWAInstallButton.tsx           # Install app button + iOS manual install instructions
│   │   ├── QuickJumpModal.tsx             # Cmd/Ctrl+K command palette for instant navigation
│   │   ├── RecurringBillModal.tsx         # Create/edit recurring monthly bill or income template
│   │   ├── RecurringBillsSection.tsx      # Pending/logged bill list + relative due urgency badge
│   │   └── TransactionTable.tsx           # Responsive desktop table / mobile cards w/ edit & delete
│   │
│   └── pages/
│       ├── HomePage.tsx                   # Public marketing landing page with interactive previews
│       ├── LoginPage.tsx                  # Google Sign-In entry screen
│       ├── SpendingOverviewPage.tsx       # Primary dashboard + Voice Agent + Quick Action buttons
│       ├── TransactionsPage.tsx           # Full monthly ledger with search & multi-filter bar
│       ├── CategoryBudgetsPage.tsx        # Budget categories, limits & recurring bills manager
│       ├── QuickAddPage.tsx               # Focused create/edit expense or income form
│       ├── StatementPage.tsx              # Monthly statement preview, Print, PDF & CSV export
│       ├── AssistantPage.tsx              # Full-screen streaming Ask AI chat w/ local history
│       └── ProfilePage.tsx                # Profile form, currency/date/theme, backup & delete
│
├── firebase-blueprint.json                # Formal JSON Schema blueprint for Firestore entities
├── firestore.rules                        # Strict owner-only, schema-validated Firestore rules
├── firebase-applet-config.example.json    # Example Firebase client config shape (real is gitignored)
├── .env.example                           # Environment variable template (no real secrets)
├── index.html                             # Entry HTML, Google Fonts, OG meta & anti-flash theme init
├── metadata.json                          # App name, description, frame permissions & capabilities
├── vercel.json                            # Vercel build config, SPA rewrites & security headers
├── vite.config.ts                         # Vite + React + Tailwind v4 + VitePWA configuration
├── tsconfig.json                          # TypeScript compiler configuration
├── eslint.config.mjs                      # ESLint configuration (includes Firestore rules plugin)
└── package.json                           # Scripts, runtime & dev dependencies
```

---

## Detailed Layer Responsibilities

### 1. Server & Serverless Layer (`server.ts`, `server/`, `api/`)
| Path | Responsibility | Notes |
| --- | --- | --- |
| `server.ts` | Boots Express + `http.createServer(app)`, sets security headers, mounts Vite middleware in dev (or static `dist/` in prod), exposes `/api/health`, `/api/finance-chat`, `/api/parse-voice-entry`, and attaches the WebSocket bridge `/api/live-transcribe`. | Used on Node.js / Cloud Run environments. |
| `server/financeChatHandler.ts` | Exports shared helpers (`cleanEnv`, `getGeminiModel`, `getGeminiLiveModel`, `getAiClient`, `getHeaderValue`, `getClientIpHash`, `checkRateLimit`, `verifyFirebaseIdToken`, `mapGeminiError`, `isRetryableError`, rate buckets) and streams NDJSON responses for Chat. | Reused by both Express and Vercel. |
| `server/parseVoiceEntryHandler.ts` | Validates live transcripts, calls Gemini Interactions API with strict JSON schema to classify into 6 intents, enforces deterministic anti-mismatch category guard (`isObviousCategoryMismatch`), and returns safe fallback category suggestions. | Reused by both Express and Vercel. |
| `server/liveTranscribeWs.ts` | Attaches `ws` WebSocketServer at `/api/live-transcribe`, verifies same-origin upgrade, authenticates via WS body frame (within 6s, never query string), streams 16kHz Int16 PCM to `GEMINI_LIVE_MODEL` (default `gemini-3.5-transcribe-live`, `v1beta`), and relays interim/final text back. | Express/Node runtime only (stateless Vercel falls back to browser `SpeechRecognition`). |
| `api/finance-chat.ts` & `api/parse-voice-entry.ts` | Thin Vercel serverless adapters forwarding `req`/`res` into the shared handlers in `server/`. | Ensures identical behavior and security on Vercel. |

### 2. Core Configuration & Schema Files
| File | Responsibility |
| --- | --- |
| `firebase-blueprint.json` | Single source of truth for Firestore entity schemas (`UserProfile`, `BudgetCategory`, `Transaction`, `RecurringBill`), field patterns, bounds, and enums. |
| `firestore.rules` | Enforces default-deny, email-verified owner-only writes, exact field allowlists, immutable keys (`uid`, `ownerId`, `id`, `createdAt`), and `parentUserExists` checks. |
| `src/domain/validation.ts` | Mirrors `firestore.rules` constants and validators client-side so invalid payloads fail early with helpful UI messages. |
| `src/config/firebase.ts` | Initializes Firebase App using `firebase-applet-config.json` (when present locally) or `VITE_FIREBASE_*` environment variables (Vercel/external hosts), configures `GoogleAuthProvider`, and enables IndexedDB offline persistence. |
| `vite.config.ts` | Configures React plugin, Tailwind v4 Vite plugin, `VitePWA` manifest/service worker precaching (`5MB` limit, Google Fonts `CacheFirst`), and `src/assets` copy hook. |
| `vercel.json` | Sets SPA rewrites (excluding `/api/*` and PWA assets), strict HTTP security headers (HSTS, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`), and zero-cache headers for `sw.js` and `manifest.webmanifest`. |

### 3. Client Application Layers (`src/`)
- **Domain & Types (`src/types/`, `src/domain/`):** Pure TypeScript contracts with zero React or Firebase imports. Keeps data structures reusable across contexts, utils, and adapters.
- **Services (`src/services/`):** Encapsulates all Firebase Auth and Firestore SDK calls behind repository interfaces (`AuthRepository`, `FinanceRepository`). Components and contexts never import `firebase/firestore` directly.
- **State Contexts (`src/context/`):**
  - `FinanceContext`: Holds auth state, profile, selected month, real-time transactions/categories/bills listeners, CRUD mutations, starter seeding, JSON export, data wipe, and account deletion.
  - `ThemeContext`: Manages `'light' | 'dark' | 'system'` preference, `prefers-color-scheme` subscription, `.dark` class on `<html>`, and `<meta name="theme-color">`.
  - `NotificationContext`: Manages transient toast alerts (success/info/error) with optional Undo actions rendered by `NotchAlert`.
- **Hooks (`src/hooks/`):** Reusable browser integration hooks (`useLiveVoice`, `useInView`, `useOnlineStatus`, `usePWAInstall`).
- **Utils (`src/utils/`):** Pure, side-effect-minimal helpers for formatting/math, RAG context retrieval, CSV escaping, and PDF generation.
- **Components (`src/components/`):** Reusable UI building blocks shared across pages (plus `OverviewVoiceHub`, intentionally mounted only on `SpendingOverviewPage`).
- **Pages (`src/pages/`):** Top-level route views mapped by the hash router in `App.tsx`.

---

## Architectural Boundaries (Rules to Preserve)

1. **No direct Firestore imports in UI:** Pages and components call methods exposed by `useFinance()`, which delegates to `src/services/backend.ts`.
2. **Backend logic lives in `server/`:** `api/*.ts` and `server.ts` stay thin wrappers so fixes and security hardening apply to both runtimes automatically.
3. **Validation stays synchronized:** Any schema change must update `firebase-blueprint.json`, `firestore.rules`, `src/domain/validation.ts`, and `src/types/finance.ts` together.
4. **Live voice stays consolidated:** `OverviewVoiceHub.tsx` is intentionally mounted solely on `SpendingOverviewPage.tsx`; avoid duplicating separate mic controls on other pages.
5. **Secrets stay server-side:** Never place `GEMINI_API_KEY`, `GEMINI_MODEL`, or `GEMINI_LIVE_MODEL` behind a `VITE_` prefix.

---

## Where to Add New Features

| Change Type | Files to Touch |
| --- | --- |
| New page / route | Add route union in `src/types/finance.ts` → create page in `src/pages/` → wire in `src/App.tsx`, `src/components/AppShell.tsx`, and `src/components/QuickJumpModal.tsx`. |
| New Firestore field or collection | Update `firebase-blueprint.json` → `firestore.rules` → `src/types/finance.ts` → `src/domain/validation.ts` → `src/services/firebase/firebaseFinanceAdapters.ts` → `src/context/FinanceContext.tsx`. |
| New API endpoint | Add shared handler in `server/` → mount in `server.ts` → add thin Vercel wrapper in `api/`. |
| New design token or dark color | Add light token in `@theme` and dark override in `html.dark` inside `src/index.css`. |
| New voice command intent | Extend schema & prompt in `server/parseVoiceEntryHandler.ts` → add confirmation card/handler in `src/components/OverviewVoiceHub.tsx`. |
