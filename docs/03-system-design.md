# 03 — System Design & Architecture

> Back to [Documentation Index](./README.md)

This document explains Clearflow's end-to-end architecture, client/server data flows, Firestore data model, security rules, HTTP/WebSocket API contracts, rate limiting, and dual runtime deployment (Node.js/Express vs. Vercel serverless).

---

## 1. High-Level System Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                   Browser / Installed PWA (React 19 SPA)                   │
│                                                                            │
│  Hash Router (App.tsx)                                                     │
│  ├── FinanceContext (auth, profile, active month, tx, categories, bills)   │
│  ├── ThemeContext (light | dark | system, meta theme-color)                │
│  └── NotificationContext (NotchAlert toasts + Undo callbacks)              │
│                                                                            │
│  Client Services & Local Persistence                                       │
│  ├── Repository Pattern (src/domain/repositories.ts → services/backend.ts) │
│  ├── Firestore IndexedDB Persistent Cache (offline reads & queued writes)  │
│  ├── localStorage (theme, date format, voice lang, per-user AI history)    │
│  └── useLiveVoice (16kHz Int16 PCM resampler + SpeechRecognition fallback) │
└──────────┬───────────────────────────┬──────────────────────────┬──────────┘
           │ Firebase Auth & SDK       │ HTTPS + Bearer ID Token  │ WSS (auth frame)
           ▼                           ▼                          ▼
┌────────────────────────┐  ┌─────────────────────────┐  ┌───────────────────┐
│   Firebase Platform    │  │   HTTP API Endpoints    │  │ WebSocket Server  │
│ • Google Sign-In       │  │ • GET  /api/health      │  │ • /api/live-      │
│ • Cloud Firestore      │  │ • POST /api/finance-chat│  │   transcribe      │
│   (owner-only, schema- │  │ • POST /api/parse-      │  │   (Express Node   │
│    validated rules)    │  │        voice-entry      │  │    runtime only)  │
│                        │  │ (Express + Vercel)      │  │                   │
└────────────────────────┘  └────────────┬────────────┘  └─────────┬─────────┘
                                         │                         │
                                         ▼                         ▼
                            ┌─────────────────────────┐  ┌───────────────────┐
                            │ Gemini Interactions API │  │ Gemini Live API      │
                            │ process.env.GEMINI_MODEL│  │ apiVersion:v1beta    │
                            │ (default:               │  │ GEMINI_LIVE_MODEL    │
                            │  gemini-3.5-flash-lite) │  │ (default: gemini-3.5 │
                            │ thinking_level: minimal │  │  -transcribe-live)   │
                            │ store: false            │  │ Bidi PCM 16kHz mono  │
                            └─────────────────────────┘  └───────────────────┘
```

---

## 2. Repository-Adapter Pattern (Client Layer)

Clearflow strictly decouples UI components from Firebase SDK specifics:

```text
Pages / Components
       │
       ▼
FinanceContext (useFinance)
       │
       ▼
src/domain/repositories.ts   (Interfaces: AuthRepository, FinanceRepository)
       │
       ▼
src/services/backend.ts      (Wires active implementation)
       │
       ├── src/services/firebase/firebaseAuthAdapter.ts
       ├── src/services/firebase/firebaseFinanceAdapters.ts
       └── src/services/firestoreErrors.ts (sanitizes errors, strips PII)
```

Benefits:
- Centralized client-side validation (`src/domain/validation.ts`) before any write hits Firestore.
- Bounded queries and clean pagination (`startAfter`, batch size `400`).
- Consistent, human-readable error messaging with no internal IDs or raw SDK leaks.

---

## 3. Firestore Data Model

All entities are synchronized verbatim across `firebase-blueprint.json`, `firestore.rules`, `src/domain/validation.ts`, and `src/types/finance.ts`.

### Collection Hierarchy

```text
/users/{userId}                              (UserProfile)
├── /categories/{categoryId}                 (BudgetCategory)
├── /transactions/{transactionId}            (Transaction — partitioned by month)
└── /recurringBills/{billId}                 (RecurringBill)
```

### Entity Field Constraints

#### `UserProfile` (`/users/{userId}`)
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `uid` | `string` | Yes (immutable) | `1–128`, `^[a-zA-Z0-9_-]+$`, equals path `userId` & `auth.uid` |
| `displayName` | `string` | Yes | `2–120`, no `< >` |
| `email` | `string` | Yes (immutable) | `3–254`, valid email, matches `request.auth.token.email` |
| `photoURL` | `string` | No | `<= 512`, empty or `https://` without spaces/`< > "` |
| `currency` | `enum` | Yes | `'INR' \| 'USD' \| 'EUR' \| 'GBP'` |
| `phone` | `string` | No | `<= 20`, empty or `^\+?[0-9\s\-().]{7,20}$` |
| `country` | `string` | No | `<= 64`, no `< >` |
| `occupation` | `string` | No | `<= 80`, no `< >` |
| `bio` | `string` | No | `<= 200`, no `< >` |
| `monthlyIncomeGoal` | `number` | No | `0 – 100,000,000` |
| `seededSampleData` | `boolean` | Yes | Tracks opt-in starter seeding |
| `createdAt` / `updatedAt` | `timestamp` | Yes | Must equal `request.time` (`createdAt` immutable) |

#### `BudgetCategory` (`/users/{userId}/categories/{categoryId}`)
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `id` | `string` | Yes (immutable) | `1–64`, `^[a-zA-Z0-9_-]+$`, equals doc ID |
| `ownerId` | `string` | Yes (immutable) | Equals `userId` & `auth.uid` |
| `name` | `string` | Yes | `1–48`, no `< >` |
| `icon` | `enum` | Yes | 12 allowlisted icons (`home`, `shopping_cart`, `restaurant`, `directions_car`, `bolt`, `subscriptions`, `flight`, `favorite`, `school`, `local_cafe`, `fitness_center`, `category`) |
| `limit` | `number` | Yes | `0 – 100,000,000` |
| `sortOrder` | `number` | Yes | `0 – 1,000` |
| `createdAt` / `updatedAt` | `timestamp` | Yes | `request.time` (`createdAt` immutable) |

#### `Transaction` (`/users/{userId}/transactions/{transactionId}`)
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `id` | `string` | Yes (immutable) | `1–64`, `^[a-zA-Z0-9_-]+$`, equals doc ID |
| `ownerId` | `string` | Yes (immutable) | Equals `userId` & `auth.uid` |
| `type` | `enum` | Yes | `'expense' \| 'income'` |
| `merchant` | `string` | Yes | `1–120`, no `< >` |
| `categoryId` | `string` | Yes | `1–64`, `^[a-zA-Z0-9_-]+$` (supports `'general'` fallback) |
| `categoryLabel` | `string` | Yes | `1–48`, no `< >` (denormalized to avoid extra reads) |
| `amount` | `number` | Yes | `> 0` and `<= 100,000,000` |
| `date` | `string` | Yes | `YYYY-MM-DD` (years `2000–2100`, validated calendar date) |
| `month` | `string` | Yes | `YYYY-MM`, must equal `date[0:7]` |
| `note` | `string` | No | `<= 240`, no `< >` |
| `paymentMethod` | `enum` | No | `'upi' \| 'cash' \| 'card' \| 'bank'` |
| `createdAt` / `updatedAt` | `timestamp` | Yes | `request.time` (`createdAt` immutable) |

#### `RecurringBill` (`/users/{userId}/recurringBills/{billId}`)
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `id` / `ownerId` | `string` | Yes (immutable) | Same ID/owner checks as above |
| `type` | `enum` | Yes | `'expense' \| 'income'` |
| `name` | `string` | Yes | `1–80`, no `< >` |
| `categoryId` / `categoryLabel` | `string` | Yes | Same slug/label rules |
| `amount` | `number` | Yes | `> 0` and `<= 100,000,000` |
| `dueDay` | `int` | Yes | `1 – 31` (clamped to month length when logged) |
| `paymentMethod` | `enum` | No | `'upi' \| 'cash' \| 'card' \| 'bank'` |
| `lastLoggedMonth` | `string` | No | `YYYY-MM` |
| `createdAt` / `updatedAt` | `timestamp` | Yes | `request.time` (`createdAt` immutable) |

> **Critical Deletion Ordering Rule:** All subcollection `delete` rules check `parentUserExists(userId)`. Therefore, account deletion **must** delete `transactions`, `categories`, and `recurringBills` in `limit(400)` batches **first**, and delete `/users/{userId}` **last**, after Google re-authentication succeeds.

---

## 4. Security Architecture

### Firestore Security Rules (`firestore.rules`)
- **Default-deny:** Unmatched paths explicitly return `false`.
- **No user listing:** `/users` `list` is explicitly denied.
- **Email verification on writes:** `create`, `update`, and `delete` require `isVerifiedOwner(userId)` (`request.auth.token.email_verified == true`).
- **Strict key allowlists:** Both `hasAll` and `hasOnly` on `create`, and `affectedKeys().hasOnly(...)` on `update`, preventing arbitrary injected fields.
- **No HTML brackets:** All free-text strings disallow `<` and `>`.

### Backend API & WebSocket Hardening
| Control | Implementation |
| --- | --- |
| **Secrets isolation** | `GEMINI_API_KEY` stays strictly server-side; all Gemini calls pass `store: false`. |
| **Fail-closed auth** | Verifies Firebase ID tokens via Identity Toolkit REST lookup using a bounded 5-minute SHA-256-keyed cache. Returns `401`/`503` on missing/invalid config or tokens. |
| **Rate limiting** | Sliding-window buckets: IP `30/min` (`ipAuthBuckets`) and authenticated UID `20/min` (`userRateBuckets`). |
| **WebSocket auth & origin** | Same-origin `Origin` header check on upgrade. Firebase token sent inside the **first JSON frame** (`auth`, 6s timeout) — **never** in query strings. |
| **WebSocket resource caps** | `maxPayload: 64KB`, `MAX_AUDIO_BASE64_LEN: 48KB`, `BASE64_PATTERN` check, `MAX_CONCURRENT_PER_USER: 2`, `MAX_SESSION_MS: 60s`. |
| **Prompt injection defense** | User transcripts and financial context wrapped in delimited tags (`<financial_data>`, `<voice_transcript>`) with closing tag stripping and system instruction treating content strictly as data. |
| **Deterministic AI guard** | `isObviousCategoryMismatch()` rejects cross-domain LLM guesses (e.g., food/tea → petrol/fuel/transport) server-side before responding. |
| **CSV formula neutralization** | Prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` so spreadsheet apps cannot execute formulas. |
| **Safe rendering** | No `dangerouslySetInnerHTML` anywhere; AI Markdown and inline bold snippets are parsed into safe React nodes. |
| **HTTP headers** | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, plus HSTS & `X-Frame-Options: DENY` on Vercel. |

---

## 5. HTTP API & WebSocket Specifications

### `GET /api/health`
- **Auth:** Public.
- **Response (`200`):** `{ "ok": true }`.

### `POST /api/finance-chat`
- **Auth:** `Authorization: Bearer <firebase-id-token>`
- **Body:** `{ question, history, context }` (JSON payload capped at `128kb` on Express; context sanitized and truncated safely).
- **Response:** `application/x-ndjson` stream emitting incremental delta events and completion/error status from `ai.interactions.create` (`process.env.GEMINI_MODEL` or `gemini-3.5-flash-lite`).

### `POST /api/parse-voice-entry`
- **Auth:** `Authorization: Bearer <firebase-id-token>`
- **Body:**
  ```json
  {
    "transcript": "tea 50 rupees via UPI",
    "currency": "INR",
    "todayDate": "2026-12-27",
    "categories": [{ "id": "petrol", "label": "Petrol" }],
    "incomeSources": [{ "id": "salary", "label": "Salary" }]
  }
  ```
- **Limits:** `transcript <= 400 chars`, `categories/incomeSources <= 32 items`.
- **Response (`200`):** `{ "action": ParsedVoiceAction }` where `action.intent` is one of:
  1. `add_transaction` (`type`, `amount`, `merchant`, `categoryId | null`, `suggestedCategoryName`, `suggestedCategoryIcon`, `paymentMethod | null`, `date`, `note`)
  2. `create_category` (`name`, `limit`, `icon`)
  3. `update_budget` (`categoryId`, `limit`)
  4. `add_recurring_bill` (`type`, `name`, `amount`, `dueDay`, `categoryId | null`, `suggestedCategoryName`, `suggestedCategoryIcon`, `paymentMethod | null`)
  5. `ask_ai` (`question`)
  6. `navigate` (`overview | transactions | budgets | statement | profile | assistant`)
  *(Also returns top-level `entry` alongside `action` for `add_transaction` compatibility.)*

### `WS /api/live-transcribe`
- **Transport:** Same-origin WebSocket (`ws://` in local HTTP, `wss://` in HTTPS).
- **Language allowlist:** `auto`, `gu-IN`, `hi-IN`, `en-IN`, `en-US` (`auto` passes `languageCodes: []` to Gemini Live API).
- **Client → Server messages:**
  - `{ "type": "auth", "token": "<firebase-id-token>", "language": "auto" }` (must arrive within 6s)
  - `{ "type": "audio", "data": "<base64 Int16 PCM 16kHz mono>" }` (chunk ~128ms / 2048 samples)
  - `{ "type": "stop" }`
- **Server → Client messages:**
  - `{ "type": "ready", "model": "<GEMINI_LIVE_MODEL or gemini-3.5-transcribe-live>" }`
  - `{ "type": "interim", "text": "..." }`
  - `{ "type": "final", "text": "..." }`
  - `{ "type": "timeout", "error": "Maximum live session length reached." }`
  - `{ "type": "stopped" }`
  - `{ "type": "error", "error": "..." }`

---

## 6. Dual Runtime Deployment Model

| Concern | Full-Stack Node.js (`server.ts`) | Vercel Serverless (`vercel.json` + `api/*.ts`) |
| --- | --- | --- |
| **Static Assets** | Express serves `dist/` in prod (Vite middleware in dev) | Vercel CDN serves `dist/` |
| **HTTP API Routes** | Handled inside Express using `server/*` | Handled by serverless functions in `api/*` reusing `server/*` |
| **Live Voice Engine** | WebSocket `/api/live-transcribe` → `GEMINI_LIVE_MODEL` (default `gemini-3.5-transcribe-live`) | Stateless functions do not hold WebSockets → `useLiveVoice` auto-falls back to live browser `SpeechRecognition` |
| **Firebase Config** | Local `firebase-applet-config.json` or `VITE_FIREBASE_*` env vars | `VITE_FIREBASE_*` env vars set in Vercel project settings |
| **SPA Routing** | Express fallback sends `dist/index.html` for non-`/api/` GETs | `vercel.json` rewrite excludes `/api/`, `/assets/`, `sw.js`, `manifest.webmanifest`, icons |

---

## 7. Offline Persistence & Browser Storage Keys

- **Firestore IndexedDB Cache:** Enabled with `persistentLocalCache` + `persistentMultipleTabManager` + `experimentalAutoDetectLongPolling`. Reads stay available offline and writes queue until reconnected.
- **`localStorage` Keys:**

| Key | Purpose | Cleared on Wipe / Delete |
| --- | --- | --- |
| `clearflow_theme` | `'light' \| 'dark' \| 'system'` theme preference | Preserved |
| `clearflow_date_format` | `'DD/MM/YYYY' \| 'MM/DD/YYYY' \| 'DD MMM YYYY'` | Preserved |
| `clearflow_voice_lang` | `'auto' \| 'gu-IN' \| 'hi-IN' \| 'en-IN'` | Preserved |
| `clearflow_ai_chat_${uid}` | Up to 30 saved Chat messages per user | Cleared on data wipe & account delete |
