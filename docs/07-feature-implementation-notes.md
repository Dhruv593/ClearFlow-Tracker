# 07 — Detailed Feature Implementation Notes

> Back to [Documentation Index](./README.md)

This document provides an engineering deep-dive for **every major feature** in Clearflow — exact files involved, libraries/APIs used, step-by-step execution flow, edge cases, and security safeguards.

---

## 7.1 Authentication & Profile Isolation
- **Files:** `src/config/firebase.ts`, `src/services/firebase/firebaseAuthAdapter.ts`, `src/context/FinanceContext.tsx`, `src/pages/LoginPage.tsx`, `src/App.tsx`
- **Technologies:** Firebase Authentication (`GoogleAuthProvider` with `prompt: 'select_account'`), `onAuthStateChanged`, `reauthenticateWithPopup`, `deleteUser`.
- **How it works:**
  1. `App.tsx` wraps the app in `FinanceProvider`, which subscribes to `onAuthStateChanged`.
  2. Authenticated routes wait until `authReady` resolves; unauthenticated visitors see `LoginPage`.
  3. On first sign-in, `ensureProfile()` creates `/users/{uid}` if it does not yet exist with safe defaults (`currency: 'INR'`, `seededSampleData: false`).
  4. Sample starter categories/transactions are **never** injected automatically — users explicitly opt in via **Load starter data** on Overview.
- **Edge cases & security:**
  - `email` and `uid` are immutable in `firestore.rules`; `create` verifies `incoming().email == request.auth.token.email`.
  - All Firestore writes require `request.auth.token.email_verified == true`.

---

## 7.2 Transactions, Payment Methods & Undo Delete
- **Files:** `src/pages/QuickAddPage.tsx`, `src/pages/TransactionsPage.tsx`, `src/components/TransactionTable.tsx`, `src/context/NotificationContext.tsx`, `src/components/NotchAlert.tsx`, `src/services/firebase/firebaseFinanceAdapters.ts`
- **Technologies:** Cloud Firestore real-time `onSnapshot` listeners, custom validation (`src/domain/validation.ts`).
- **How it works:**
  1. Transactions store a denormalized `month` (`YYYY-MM`) partition key equal to `date.slice(0, 7)` and a denormalized `categoryLabel` so list rendering never triggers extra category lookups.
  2. `FinanceContext` attaches a single bounded listener per active month (`where('ownerId', '==', uid)` + `where('month', '==', selectedMonth)`).
  3. Optional `paymentMethod` supports `'upi' | 'cash' | 'card' | 'bank'`.
  4. `QuickAddPage` provides quick-repeat merchant chips, Today/Yesterday date shortcuts, and **Save & add another**. While typing an expense amount, it calculates live **budget impact** (subtracting the previous amount when editing an existing record so totals stay accurate).
  5. Deleting a transaction calls `deleteTransaction()` immediately and pushes a `NotchAlert` toast with an **Undo** action callback that re-creates the transaction if tapped before the progress timer expires.
- **Edge cases:**
  - Calendar date validation rejects nonexistent dates like `2026-02-31`.
  - Amounts are rounded to 2 decimals and capped between `> 0` and `100,000,000`.

---

## 7.3 Category Budgets & Safe-to-Spend Today
- **Files:** `src/pages/CategoryBudgetsPage.tsx`, `src/components/BudgetModals.tsx`, `src/components/BudgetProgressRow.tsx`, `src/components/CategoryIcon.tsx`, `src/utils/format.ts`
- **Technologies:** Firestore `onSnapshot`, Lucide icon mapping (`ALLOWED_BUDGET_ICONS` — 12 allowlisted names).
- **How it works:**
  1. Each budget category stores `{ id, ownerId, name, icon, limit, sortOrder, createdAt, updatedAt }`.
  2. Client aggregates active-month expense transactions by `categoryId` to compute `spent`, `remaining`, and `percentUsed`.
  3. `BudgetProgressRow` maps utilization to semantic + text states:
     - `< 85%`: Cobalt (`primary`)
     - `85% – 99%`: Amber (`warning`) + **Near limit** label
     - `> 100%`: Red (`error`) + **Over budget** label
  4. `getSafeToSpendToday()` divides total remaining unspent monthly budget by the number of days left in the active month (inclusive of today). If total spend exceeds total budget, it displays an **Over budget** warning instead of a negative allowance.

---

## 7.4 Recurring Monthly Bills
- **Files:** `src/components/RecurringBillsSection.tsx`, `src/components/RecurringBillModal.tsx`, `src/pages/SpendingOverviewPage.tsx`, `src/services/firebase/firebaseFinanceAdapters.ts`
- **Technologies:** Cloud Firestore subcollection `/users/{uid}/recurringBills/{billId}`.
- **How it works:**
  1. Users create monthly bill or income templates with `name`, `amount`, `dueDay` (`1..31`), `categoryId`/`categoryLabel`, and optional `paymentMethod`.
  2. `getBillDueStatus()` computes relative urgency against today's date for the active month (`Overdue by X days`, `Due today`, `Due tomorrow`, `Due in X days`, `Was due Xth`).
  3. Clicking **Mark paid** (or **Log received** for income) clamps `dueDay` to the active month's maximum days (e.g., `31` → `28` in Feb), writes a real transaction for that date, and updates `lastLoggedMonth` to the active `YYYY-MM` so the bill leaves the pending urgency banner immediately.

---

## 7.5 Interactive Daily Spending Chart
- **Files:** `src/components/DailySpendingChart.tsx`, `src/utils/format.ts` (`getDailySpendingSeries`, `getMonthDailySpendingSeries`)
- **Technologies:** Pure responsive flex/SVG layout (zero external charting bundle overhead).
- **How it works:**
  1. Accepts `points` (last 7 days) and optional `monthPoints` (every day of the selected month).
  2. Toggle between **7d** and **Month** views seamlessly when `monthPoints` are supplied.
  3. Renders a subtle dashed average horizontal reference line calculated across non-zero/active days.
  4. Suppresses noisy zero-value desktop bar labels while supporting hover/click (desktop) and tap (mobile) inspection showing the exact date and formatted currency amount.

---

## 7.6 Chat Assistant (Streaming RAG)
- **Files:** `src/pages/AssistantPage.tsx`, `src/utils/financeRag.ts`, `server/financeChatHandler.ts`, `api/finance-chat.ts`
- **Technologies:** `@google/genai` (`ai.interactions.create`), `process.env.GEMINI_MODEL` (default `gemini-3.5-flash-lite`, `thinking_level: 'minimal'`, `store: false`), NDJSON streaming over `fetch`.
- **Step-by-step flow:**
  1. Client fetches up to 6 months of transactions and calls `retrieveFinancialContext()` to build a compact JSON summary (totals, category budgets, bills, and relevant transactions with internal IDs stripped).
  2. Sends `{ question, history, context }` with `Authorization: Bearer <firebase-id-token>` to `POST /api/finance-chat`.
  3. Server verifies the token via Identity Toolkit lookup (5-min SHA-256 cache), checks IP (`30/min`) and UID (`20/min`) sliding-window rate limits, sanitizes input, strips closing `<financial_data>` tags, and streams NDJSON text deltas.
  4. `AssistantPage` parses streamed Markdown into safe React nodes (headings, bullet lists, aligned numeric tables, bold totals — no `dangerouslySetInnerHTML`), adds a **Copy** button with 1.8s feedback, shows contextual follow-up prompt chips, and persists up to 30 messages per user in `localStorage` (`clearflow_ai_chat_${uid}`).

---

## 7.7 Unified Live Voice Agent (Overview Only)
- **Files:** `src/components/OverviewVoiceHub.tsx`, `src/hooks/useLiveVoice.ts`, `server/liveTranscribeWs.ts`, `server/parseVoiceEntryHandler.ts`, `api/parse-voice-entry.ts`, `src/pages/SpendingOverviewPage.tsx`
- **Technologies:**
  - `ws` (`^8.23.4`) WebSocket server on Node.js (`server.ts`)
  - Gemini Live API (`process.env.GEMINI_LIVE_MODEL`, default `gemini-3.5-transcribe-live`, `apiVersion: 'v1beta'`) for real-time speech transcription
  - Gemini Interactions API (`process.env.GEMINI_MODEL`, default `gemini-3.5-flash-lite`, strict JSON `response_format` schema) for 6-intent routing
  - Web Audio API (`AudioContext`, `ScriptProcessorNode`, linear PCM resampler, RMS level metering)
  - Browser `SpeechRecognition` / `webkitSpeechRecognition` automatic fallback
- **How live audio streaming works (no file uploads):**
  1. User taps the floating bottom-right **Voice** button on Overview.
  2. `useLiveVoice` requests microphone permission (`echoCancellation`, `noiseSuppression`, `autoGainControl`), opens `wss://<host>/api/live-transcribe`, and sends `{ type: 'auth', token, language }` inside the first WebSocket frame (never in the URL).
  3. Hardware audio (typically `44.1kHz` or `48kHz` Float32) is linearly resampled in the browser to **16kHz mono signed Int16 PCM**, muted from speakers via a `0`-gain node to prevent echo, and streamed in ~`128ms` (`2048`-sample) base64 chunks.
  4. RMS amplitude is normalized into `audioLevel` (`0..1`) every ~`65ms` to drive the layered audio-reactive **Voice Orb** rings.
  5. If the WebSocket cannot connect before becoming ready (e.g., stateless Vercel serverless hosting), `useLiveVoice` automatically falls back to live browser `SpeechRecognition` with zero recording uploads.
- **Language support:**
  - Choice persists in `localStorage` under `clearflow_voice_lang`: **Auto** (`languageCodes: []`), **ગુજરાતી (`gu-IN`)**, **हिन्दी (`hi-IN`)**, and **English (`en-IN`)**.
  - Supports native scripts as well as mixed Romanized Gujlish/Hinglish (*"cha na 50 rupiya UPI thi"*).
- **5-second silence watchdog:**
  - `silenceTimeoutMs: 5000`, `SPEECH_LEVEL_THRESHOLD: 0.09`.
  - Resets whenever mic speech amplitude rises above threshold or a new interim/final transcript chunk arrives.
  - Displays a calm countdown (`silenceRemainingSec` + progress bar) during the final **3.5 seconds** of quiet.
  - When silence hits 5 seconds:
    - **If nothing was spoken:** cleanly stops mic/socket and **auto-closes** the Voice Agent sheet.
    - **If words were spoken:** finalizes the transcript and **auto-submits** hands-free.
- **6-intent command routing & confirmation cards:**
  - `add_transaction`, `create_category`, `update_budget`, `add_recurring_bill`, `ask_ai` (streams quick inline reply from `/api/finance-chat` with safe `**bold**` formatting), and `navigate` (switches hash route directly).
  - Every mutation displays an editable confirmation card — **nothing writes to Firestore until the user taps Save**.
- **Anti-mismatch category safety (solving *"Tea ₹50 → Petrol"*):**
  1. **Strict LLM system instructions:** Explicitly forbids mapping food/drink/tea/chai/coffee/snacks into Petrol/Fuel/Transport/Housing/Utilities; requires returning `categoryId: null` with a `suggestedCategoryName` + `suggestedCategoryIcon` when no category genuinely matches.
  2. **Deterministic server guard (`isObviousCategoryMismatch`):** Uses regex checks across English, Gujarati, and Hindi terms to null out any food/drink expense mapped into a fuel/transport label even if the model slipped.
  3. **Smart fallback suggestion (`inferFallbackSuggestion`):** Infers clean suggestions (e.g., *Cafe & Tea* / `local_cafe`, *Dining* / `restaurant`, *Groceries* / `shopping_cart`, *Health* / `favorite`, *Utilities* / `bolt`).
  4. **Safe client fallback:** `OverviewVoiceHub` **never** falls back to `categories[0]`. Unmatched expenses select an existing General/Other category (or `'general'`), and offer a one-tap **Create “[suggestedCategoryName]” category** toggle so the user can create and assign it in the same confirmation step.
- **Security limits on `/api/live-transcribe`:**
  - Same-origin `Origin` check, 6s auth frame timeout, max `2` concurrent sessions per UID, `60s` max session length, `64KB` max WS payload, `48KB` max base64 audio string, strict `ALLOWED_LANGUAGES` allowlist, clean upstream close on stop/error/disconnect.

---

## 7.8 Monthly Statements (Print, PDF & CSV)
- **Files:** `src/pages/StatementPage.tsx`, `src/utils/statementPdf.ts`, `src/utils/statement.ts`
- **Technologies:** `jsPDF` (`^4.2.1`) + `jspdf-autotable` (`^5.0.9`), RFC-4180 CSV serializer, CSS `@media print`.
- **How it works:**
  1. Renders an executive monthly statement preview showing Income, Expenses, Net Savings, Category Breakdown, and full transaction ledger.
  2. **Download PDF:** Generates a vector PDF completely client-side with summary metrics, category table, and transaction ledger (zero server upload).
  3. **Download CSV:** Quotes fields per RFC-4180 and neutralizes spreadsheet formula injection by escaping leading `=`, `+`, `-`, `@`, `\t`, `\r`.
  4. **Print:** Triggers `window.print()`, where `@media print` in `src/index.css` forces light paper colors even if Dark Mode is enabled and hides sidebar/nav chrome.

---

## 7.9 Dark Mode Toggle
- **Files:** `src/context/ThemeContext.tsx`, `src/index.css`, `index.html`, `src/components/AppShell.tsx`, `src/pages/ProfilePage.tsx`
- **Technologies:** Tailwind CSS v4 `@custom-variant dark (&:where(.dark, .dark *));`, CSS custom properties, `matchMedia('(prefers-color-scheme: dark)')`.
- **How it works:**
  1. Supports `'light' | 'dark' | 'system'`, persisted under `localStorage` key `'clearflow_theme'`.
  2. An inline synchronous `<script>` inside `index.html` checks the saved preference (or system setting) and applies `.dark` to `<html>` **before React mounts**, preventing any flash of wrong theme.
  3. `ThemeContext` toggles `.dark` on `document.documentElement`, subscribes to OS color-scheme changes when in `'system'` mode, and updates `<meta name="theme-color">` (`#0F1117` dark / `#0037B0` light).

---

## 7.10 Account Backup, Data Wipe & Account Deletion
- **Files:** `src/pages/ProfilePage.tsx`, `src/components/ConfirmActionModal.tsx`, `src/context/FinanceContext.tsx`, `src/services/firebase/firebaseFinanceAdapters.ts`, `src/services/firebase/firebaseAuthAdapter.ts`
- **Technologies:** Firestore paginated `getDocs` (`startAfter`, chunks of `400` up to `25` pages), `writeBatch` deletion, `reauthenticateWithPopup`, `deleteUser`.
- **How it works:**
  - **Export full backup (JSON):** Reads user profile, local theme/date preferences, all categories, all recurring bills, and all transactions across all months (paginated cleanly), strips internal `ownerId` fields, wraps with schema version + `exportedAt` timestamp, and triggers a browser download of `clearflow-backup-YYYY-MM-DD.json`.
  - **Delete my data:** Opens `ConfirmActionModal` requiring the user to type `DELETE`. Batch-deletes `transactions`, `categories`, and `recurringBills` in chunks of `400`, clears `clearflow_ai_chat_${uid}`, resets `seededSampleData: false`, and keeps the user's profile and sign-in intact.
  - **Delete account:** Opens `ConfirmActionModal` requiring typed `DELETE`, then executes in strict order:
    1. Calls `reauthenticateWithGoogle()` (`reauthenticateWithPopup`) **first** — if cancelled or failed, nothing is deleted.
    2. Deletes all subcollections (`transactions`, `categories`, `recurringBills`) **before** the parent doc (required by `parentUserExists(userId)` in `firestore.rules`).
    3. Deletes `/users/{uid}`.
    4. Clears local AI chat cache (`clearflow_ai_chat_${uid}`).
    5. Calls Firebase `deleteUser()`.

---

## 7.11 Quick Jump Palette & Progressive Web App (PWA)
- **Files:** `src/components/QuickJumpModal.tsx`, `src/components/AppShell.tsx`, `src/components/PWAInstallButton.tsx`, `src/components/OfflineIndicator.tsx`, `src/hooks/usePWAInstall.ts`, `src/hooks/useOnlineStatus.ts`, `vite.config.ts`
- **Technologies:** `vite-plugin-pwa` (`^2.0.0`), Workbox precaching + runtime `CacheFirst` for Google Fonts, Firestore `persistentLocalCache` + `persistentMultipleTabManager`.
- **How it works:**
  1. `AppShell` listens globally for `Cmd/Ctrl + K` (ignoring shortcuts when not appropriate) to open `QuickJumpModal` for keyboard-navigable jumps to every page or Add Expense/Income.
  2. `usePWAInstall` captures `beforeinstallprompt` on Chromium/Android/Desktop and shows a guided manual install instruction modal on iOS Safari.
  3. `vite-plugin-pwa` generates `manifest.webmanifest` and `sw.js` (`registerType: 'autoUpdate'`, `5MB` precache limit, `CacheFirst` 1-year Google Fonts cache).
  4. `vercel.json` serves `sw.js` and `manifest.webmanifest` with `Cache-Control: public, max-age=0, must-revalidate` so updates propagate quickly.
