# 02 — Product Requirements Document (PRD)

> Back to [Documentation Index](./README.md)

| Metadata | Value |
| --- | --- |
| **Product Name** | Clearflow |
| **Category** | Personal Finance, Budgeting & Voice-Assisted Expense Tracker |
| **Platforms** | Responsive Web App + Installable Progressive Web App (Desktop, Tablet, Mobile) |
| **Primary Markets** | India-first (`INR`, `UPI`, English/Gujarati/Hindi) with global currency support (`USD`, `EUR`, `GBP`) |
| **Authentication** | Google Sign-In (Firebase Authentication) |
| **Storage** | Cloud Firestore with IndexedDB offline persistence |

---

## 1. Vision

Help individuals track daily expenses and income effortlessly, stay within monthly category budgets, stay on top of recurring bills, and understand their spending through natural language and live voice — **privately, quickly, and even offline**.

---

## 2. Problem Statement

Most personal finance applications create friction for everyday manual tracking:
1. **Slow entry flows:** Users abandon trackers when logging a small daily expense (like ₹50 for tea) requires navigating multiple forms, dropdowns, and modals.
2. **Bank-linking privacy concerns:** Many apps force open-banking or SMS scraping access, which privacy-conscious users dislike.
3. **Poor regional & multilingual UX:** Few apps support India-first workflows (`INR`, `UPI`, `Cash`, `Card`, `Bank`) or natural spoken code-switching across **English, ગુજરાતી (Gujarati), and हिन्दी (Hindi)**.
4. **Noisy, stressful dashboards:** Cluttered charts, badge-heavy rows, and unclear daily pacing make it hard to answer simple questions like *"How much can I safely spend today?"*
5. **Unclear data ownership:** Users rarely get effortless full JSON backup exports or guaranteed, verified account/data deletion.

Clearflow solves these problems with a calm, fast, privacy-first workspace powered by optional live voice actions and grounded AI Q&A.

---

## 3. Target Audience & User Personas

| Persona | Profile | Primary Needs |
| --- | --- | --- |
| **Daily Commuter / Salaried Professional** | Tracks groceries, petrol, rent, UPI tea/snacks, and salary monthly. | Ultra-fast expense logging (manual or voice in Gujarati/Hindi/English), recurring rent reminders, safe-to-spend-today readout. |
| **Student / Young Earner** | Lives on a fixed monthly allowance or stipend with tight category limits. | Simple category caps, clear warning before overspending, clean mobile bottom-tab UX, dark mode for night use. |
| **Freelancer / Independent Worker** | Irregular income streams, tracks client payments and deductible expenses. | Multi-source income tracking, searchable ledger with payment method filters, printable PDF & CSV monthly statements. |
| **Privacy-First Tracker** | Refuses SMS/bank scraping; wants ownership of personal financial history. | Zero bank linking, owner-only database isolation, one-click JSON backup, verified Delete Data / Delete Account controls. |

---

## 4. Core Product Goals

1. **Zero-friction capture:** Log an expense or income in seconds manually (`QuickAddPage`), via quick-repeat merchant chips, or hands-free via the unified live **Voice Agent** on Overview.
2. **At-a-glance clarity:** Surface monthly Income, Expenses, Net Savings, Daily Spending Pace (`7d / Month`), Safe-to-Spend-Today, and Category Budget Progress cleanly on one screen.
3. **Proactive monthly planning:** Track recurring monthly bills with due-date urgency indicators and one-tap logging.
4. **Accurate, grounded AI assistance:** Answer spending questions strictly from the user's loaded records (**Ask AI**), and route live voice commands accurately without forcing unrelated expenses into the wrong category (e.g., preventing *Tea ₹50* from landing in *Petrol*).
5. **Total trust & control:** Strict owner-only access, confirmation-before-save on all voice mutations, one-click JSON export, Undo-capable deletes, and re-authenticated account deletion.
6. **Offline resilience:** Work smoothly as an installable PWA with cached reads and queued writes when connectivity drops.

---

## 5. Non-Goals (Out of Scope)

- Automated bank API syncing, open-banking aggregation, or SMS/email receipt scraping.
- Multi-user shared household wallets, group split-bill ledgers, or peer-to-peer transfers.
- Stock/crypto portfolio tracking, brokerage execution, or net-worth investment calculators.
- Licensed tax filing, legal, accounting, or personalized investment advisory services.
- Server-side audio file recording or cloud storage of raw microphone recordings.

---

## 6. Functional Requirements

### FR-1: Landing & Authentication
- **FR-1.1:** Public marketing landing page (`/`) explaining features with interactive INR dashboard/budget slider previews and footer links.
- **FR-1.2:** One-tap Google Sign-In (`/login`) via Firebase Auth (`prompt: 'select_account'`).
- **FR-1.3:** Protected routes wait for auth readiness; unauthenticated access redirects to login.
- **FR-1.4:** First-time users get a clean empty state with an optional one-click **Load starter data** button (never forced).

### FR-2: Spending Overview Dashboard (`/overview`)
- **FR-2.1:** Month selector (`< Previous | Month YYYY | Next >`) scoping all KPIs, charts, budgets, and transactions.
- **FR-2.2:** KPI summary cards for **Income**, **Expenses**, and **Net Savings** with tabular monospace figures.
- **FR-2.3:** Protected quick actions: desktop **`Expense / Income`** and mobile **`Add expense / Add income`** buttons at the top of Overview.
- **FR-2.4:** Interactive **Daily Spending Chart** supporting `7d` and full `Month` views, dashed average line, and click/tap bar inspection.
- **FR-2.5:** Pending **Recurring Bills** urgency strip showing overdue/due-today/upcoming items with one-tap **Mark paid / Log received**.
- **FR-2.6:** **Budget Limits** preview with **Safe-to-Spend Today** metric and progress bars.
- **FR-2.7:** **Recent Transactions** preview with quick link to the full ledger.
- **FR-2.8:** Floating bottom-right **Voice** trigger opening the unified **Live Voice Agent** strictly on Overview.

### FR-3: Transactions Ledger & Entry (`/transactions`, `/add-expense`, `/add-income`)
- **FR-3.1:** Full monthly ledger with live search (merchant, category, note) and filters for **Type** (`All`/`Expense`/`Income`), **Category**, and **Payment Method** (`UPI`/`Cash`/`Card`/`Bank`).
- **FR-3.2:** Focused Add/Edit form supporting quick-repeat merchant chips, live budget-impact preview while typing an amount, Today/Yesterday chips, optional payment method, optional note, and **Save & add another**.
- **FR-3.3:** Deleting a transaction shows a floating **NotchAlert** toast with a one-tap **Undo** action that restores the record.

### FR-4: Category Budgets & Recurring Bills (`/budgets`)
- **FR-4.1:** Create custom expense categories with a validated name (1–48 chars), icon (from 12 allowlisted icons), and monthly limit (`0–100,000,000`).
- **FR-4.2:** Edit monthly limits inline and monitor spent, remaining, near-limit (`>= 85%`), and over-budget (`> 100%`) states paired with text labels.
- **FR-4.3:** Create, edit, and delete recurring monthly bill/income templates (`dueDay` 1–31, optional default payment method).
- **FR-4.4:** Logging a recurring bill clamps `dueDay` to the active month's length (e.g., Feb 28), creates a transaction, and updates `lastLoggedMonth`.

### FR-5: Unified Live Voice Agent (Overview Only)
- **FR-5.1:** Real-time live speech streaming with **no audio file upload**. Uses WebSocket streaming to Gemini Live API where available, with automatic fallback to browser live `SpeechRecognition`.
- **FR-5.2:** Language switcher persisted locally: **Auto**, **ગુજરાતી (`gu-IN`)**, **हिन्दी (`hi-IN`)**, and **English (`en-IN`)**, supporting native scripts and mixed Gujlish/Hinglish.
- **FR-5.3:** 5-second silence watchdog: displays a calm countdown during the final 3.5s. Auto-closes if no speech occurs for 5s; auto-submits hands-free if words were spoken before a 5s pause.
- **FR-5.4:** Multi-intent routing supporting **6 actions**: `add_transaction`, `create_category`, `update_budget`, `add_recurring_bill`, `ask_ai`, and `navigate`.
- **FR-5.5:** Anti-mismatch category guard prevents forcing unrelated items (e.g., Tea/Chai/Food) into unrelated categories (e.g., Petrol/Fuel/Transport). Unmatched items default safely to **General** and offer a one-tap **Create “[suggested category]” category** toggle.
- **FR-5.6:** Never auto-saves mutations to Firestore; always displays an editable confirmation card first.

### FR-6: Ask AI Assistant (`/assistant`)
- **FR-6.1:** Streaming natural-language answers grounded strictly in up to 6 months of the user's loaded records (totals, budgets, bills, relevant transactions).
- **FR-6.2:** Renders structured Markdown headings, lists, bold totals, and numeric tables; supports **Copy** button and contextual follow-up prompt chips.
- **FR-6.3:** Persists up to 30 recent messages per user in `localStorage` (`clearflow_ai_chat_${uid}`).

### FR-7: Statements & Exports (`/statement`)
- **FR-7.1:** Formatted monthly report summarizing Income, Expenses, Net Savings, category breakdown, and full transaction ledger.
- **FR-7.2:** Client-side **Download PDF** (vector `jsPDF`) and **Download CSV** (RFC-4180 formula-safe escaping).
- **FR-7.3:** Browser print stylesheet automatically resets dark mode to crisp white paper and hides navigation chrome.

### FR-8: Profile, Theme & Data Controls (`/profile`)
- **FR-8.1:** Editable personal details (`displayName`, `phone`, `country`, `occupation`, `bio`, `monthlyIncomeGoal`) with dirty-state **Discard / Save** bar.
- **FR-8.2:** Preferences for Currency (`INR`/`USD`/`EUR`/`GBP`), Date Format (`DD/MM/YYYY`, `MM/DD/YYYY`, `DD MMM YYYY`), and **Light / Dark / System** appearance toggle (also accessible from the app shell).
- **FR-8.3:** One-click **Export full backup (JSON)** bundling profile, preferences, all categories, recurring bills, and paginated transactions across all months.
- **FR-8.4:** **Delete my data** (wipes all transactions/categories/bills, keeps profile/login) and **Delete account** (re-authenticates with Google first, deletes all subcollections, profile doc, local AI cache, and Firebase Auth account). Both require typing `DELETE`.

### FR-9: Shortcuts & PWA
- **FR-9.1:** `Cmd/Ctrl+K` opens Quick Jump command palette for fast keyboard navigation across pages and entry actions.
- **FR-9.2:** Installable PWA with custom icons, manifest, service worker precaching, Google Fonts `CacheFirst`, and subtle offline connectivity banner.

---

## 7. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| **Performance** | Sub-second local UI transitions; monthly Firestore listeners bounded strictly to the selected `YYYY-MM`; low-latency ~128ms audio chunks for live voice. |
| **Security & Privacy** | Zero client-side AI keys (`GEMINI_API_KEY` server-only, `store: false`); fail-closed Firebase ID token verification on all API/WS routes; IP (`30/min`) and UID (`20/min`) rate limiting; strict owner-only `firestore.rules`. |
| **Accessibility** | Semantic labels, keyboard-navigable modals (`Escape` close, focus traps), color + text/icon status pairing, `tabular-nums`, and `prefers-reduced-motion` support. |
| **Reliability & Offline** | Firestore `persistentLocalCache` + multi-tab manager; clean error boundaries; automatic WebSocket → browser `SpeechRecognition` fallback on stateless hosts. |
| **Theme Integrity** | Full Light/Dark/System parity with zero flash-of-wrong-theme on reload (synchronous `<head>` init script) and light-mode reset for printing. |

---

## 8. Key User Flows

### Flow A: First-Time Onboarding
`HomePage (interactive preview)` → `Google Sign-In` → `SpendingOverviewPage (empty state)` → *optional* `Load starter data` OR `Add category / Add expense`.

### Flow B: Manual Daily Entry
`Overview → Expense / Income` → enter amount (watch live budget impact) → choose category & payment method (`UPI`/`Cash`/`Card`/`Bank`) → select date (`Today`/`Yesterday`) → `Save` (or `Save & add another`).

### Flow C: Hands-Free Live Voice Action (Overview Only)
`Overview → Voice button` → choose language (`Auto / ગુ / हि / EN`) → speak command → live transcript updates with audio-reactive Orb → 5s silence auto-submits (or auto-closes if silent) → server routes to 1 of 6 intents → review editable confirmation card (or read quick AI answer / auto-navigate) → `Save`.

### Flow D: Monthly Review & Export
`Statement` → switch target month → inspect category totals & ledger → `Print` (auto light mode), `Download PDF`, or `Download CSV`.

### Flow E: Backup & Account Deletion
`Profile` → `Export full backup (JSON)` → verify download → `Delete account` → type `DELETE` → complete Google re-authentication popup → all subcollections, profile, local cache, and Auth user deleted → redirected to login.

---

## 9. Success Metrics & Future Roadmap

### Suggested Product Metrics
- **Time to log an expense:** Median time from opening Overview to saved entry (manual < 12s, voice < 8s).
- **Voice accuracy & safety:** % of voice confirmation cards saved without manual category override; **0%** cross-domain forced mismatches (e.g., Tea → Petrol).
- **Monthly retention:** % of signed-in users logging entries across consecutive months and checking Statement/Budgets.
- **Trust feature adoption:** JSON backup completion rate and smooth error-free deletion flows.

### Potential Future Enhancements (Backlog)
- CSV/JSON **import** (restore from a Clearflow backup file).
- Configurable budget threshold alerts (e.g., email or in-app reminder at 80% / 100%).
- Savings goals & emergency fund progress trackers.
- Multi-month trend comparison charts (MoM category spend deltas).
- Custom recurring frequencies (weekly, quarterly, yearly) beyond monthly bills.
