# 06 — Features Overview

> Back to [Documentation Index](./README.md)

A complete catalog of Clearflow's user-facing pages and capabilities, showing where each feature lives, whether it requires sign-in, and how it behaves offline.

---

## Feature & Route Catalog

| Page / Feature | Hash Route | Auth Required | Offline Support | Summary |
| --- | --- | --- | --- | --- |
| **Public Landing Page** | `#/` | No | Cached via PWA | Marketing overview of Clearflow with interactive INR dashboard & budget slider previews, Ask AI showcase, scroll reveals, responsive mobile drawer, and footer links. |
| **Google Sign-In** | `#/login` | No | Requires network for auth | One-tap Google Sign-In (`select_account` prompt), clean brand card, auth error handling. |
| **Spending Overview** | `#/overview` | Yes | Full cached reads + queued writes | Primary dashboard: Month switcher, Income / Expenses / Net Savings KPIs, `Expense / Income` (desktop) & `Add expense / Add income` (mobile) quick buttons, `7d / Month` Daily Spending Chart, pending recurring bill banner, Budget Limits preview + Safe-to-Spend-Today, Recent Transactions, and the **unified floating Live Voice Agent**. |
| **Transactions Ledger** | `#/transactions` | Yes | Full cached reads + queued writes | Complete monthly ledger with instant search, Type (`All`/`Expense`/`Income`), Category, and Payment Method (`UPI`/`Cash`/`Card`/`Bank`) filters, Edit trigger, and Undo-capable Delete. |
| **Category Budgets & Recurring Bills** | `#/budgets` | Yes | Full cached reads + queued writes | Manage custom spending categories (name, icon from 12 options, monthly limit), inspect live progress bars (`Healthy`, `Near limit`, `Over budget`), and manage recurring monthly bill/income templates with relative due-date urgency. |
| **Quick Add / Edit Entry** | `#/add` (expense/income mode) | Yes | Full cached reads + queued writes | Focused entry form with Expense/Income toggle, quick-repeat merchant chips, live budget-impact preview while typing, payment method selector, Today/Yesterday chips, optional note, and **Save & add another**. |
| **Monthly Statements** | `#/statement` | Yes | Works fully offline (client-side PDF/CSV) | Formal monthly financial report showing summary totals, category breakdown, and full transaction table. Includes **Print** (auto light-mode paper reset), **Download PDF** (vector `jsPDF`), and **Download CSV** (formula-safe). |
| **Ask AI Assistant** | `#/assistant` | Yes | History cached locally; new answers need network | Full-screen streaming AI chat grounded strictly in up to 6 months of your own records. Renders Markdown tables/lists/bold totals, Copy button, contextual follow-up chips, and per-user `localStorage` chat history. |
| **Unified Live Voice Agent** | Floating button on `#/overview` only | Yes | Requires network for live transcription/routing | Single modern audio-reactive bottom sheet supporting **Auto / ગુજરાતી / हिन्दी / English** (and mixed speech) for 6 actions: log expense/income, create category, update budget, add recurring bill, quick AI answer, and page navigation. Includes 5s silence auto-close/auto-submit, smart category fallback, and editable confirmation cards. |
| **Profile, Theme & Data Controls** | `#/profile` | Yes | Profile edits queue offline; backup reads cache | Editable personal details with dirty-state Discard/Save tracking, Currency (`INR`/`USD`/`EUR`/`GBP`), Date Format (`DD/MM/YYYY`, `MM/DD/YYYY`, `DD MMM YYYY`), **Light / Dark / System** theme toggle, **Export full backup (JSON)**, **Delete my data**, and **Delete account**. |
| **Quick Jump Palette** | `Cmd/Ctrl + K` (global) | Yes | Yes | Keyboard-navigable command palette to jump to any page or start adding an expense/income immediately. |
| **PWA & Offline Banner** | Global | Both | Yes | Installable on Android, iOS (guided instructions modal), and desktop. Displays a subtle banner when the browser goes offline. |

---

## Unified Voice Agent Capabilities (Overview Only)

Instead of scattering separate microphone buttons across pages, **every voice action runs from the single floating `Voice` hub on Overview**:

| Intent | Example Spoken Commands (English / Gujarati / Hindi) | Result |
| --- | --- | --- |
| **`add_transaction`** | *"Tea 50 rupees via UPI"*, *"ચા ના 50 રૂપિયા UPI થી"*, *"Salary 45000 bank"* | Opens editable transaction confirmation card. If no existing category matches, defaults safely to **General** and offers a one-tap **Create “[suggested]” category** toggle. |
| **`create_category`** | *"Create Travel category with 5000 budget"*, *"નવી કેટેગરી બનાવો ચા માટે 500"* | Opens editable new-category card (name, icon, monthly limit) before saving. |
| **`update_budget`** | *"Set Groceries budget to 8000"*, *"પેટ્રોલ નું બજેટ 3000 કરો"* | Opens editable budget update card pre-selected to the matching existing category. |
| **`add_recurring_bill`** | *"Add rent 12000 due on 5th"*, *"દર મહિને 5 તારીખે ભાડું 12000"* | Opens editable recurring bill card (name, amount, due day, category, payment method). |
| **`ask_ai`** | *"How much did I spend on food this month?"*, *"આ મહિને કેટલો ખર્ચ થયો?"* | Streams a quick grounded answer right inside the Voice Agent sheet (with safe bold formatting). |
| **`navigate`** | *"Open budgets"*, *"Show monthly statement"*, *"Go to transactions"* | Smoothly navigates straight to the requested page. |

---

## Key Trust, Safety & Polish Highlights

- **Zero audio file uploads:** Live microphone audio streams directly in real time (no recording files saved or uploaded).
- **Zero cross-domain category mistakes:** Unrelated items like *Tea ₹50* are never forced into *Petrol/Fuel/Transport*.
- **Undo-capable deletes:** Deleting any transaction displays a floating `NotchAlert` with an instant **Undo** action.
- **Full data ownership:** One-click JSON export bundles your profile, preferences, all categories, recurring bills, and all transactions across all months.
- **Verified destructive actions:** Both **Delete my data** and **Delete account** require typing `DELETE`; account deletion also re-authenticates with Google before deleting anything.
- **Theme parity & crisp printing:** Switch smoothly between Light, Dark, and System; printing any statement automatically outputs clean white paper with dark ink.

---

For technical implementation details of every feature above, continue to **[07 — Detailed Feature Implementation Notes](./07-feature-implementation-notes.md)**.
