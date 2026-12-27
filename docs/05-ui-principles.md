# 05 — UI & UX Principles

> Back to [Documentation Index](./README.md)

These principles govern layout, typography, interaction patterns, accessibility, and tone across every screen in **Clearflow**.

---

## 1. Clarity Over Density
- Personal finance already carries cognitive weight; interfaces should feel **calm, spacious, and scannable**.
- Prefer single-level card elevation (`bg-surface-container-lowest` with `1px solid outline-variant`) over heavy box-in-box nesting or thick drop shadows.
- Give KPI totals, progress rows, and tables generous breathing room so the user grasps their financial position within two seconds of opening Overview.

## 2. Tabular Financial Discipline
- Every currency figure, percentage, date, daily average, and countdown timer uses `tabular-nums` (paired with `Spline Sans Mono` where numeric alignment matters most).
- Prevents horizontal jitter as numbers update in real time and ensures decimal points and currency columns line up vertically in ledgers and statements.

## 3. Calm, Zero-Pill Metadata
- Avoid noisy clusters of colored rounded badge pills for static metadata.
- Render secondary attributes (date, category, payment method, due status) as clean inline text separated by a middle dot (`·`), e.g.: `27 Dec 2026 · Dining · UPI`.
- Reserve bordered/filled pill or segmented controls **strictly** for interactive elements (buttons, filter toggles, language switchers, quick-repeat chips).

## 4. Accessible Color + Label Pairing (Never Hue Alone)
- Semantic status colors (`success`, `warning`, `error`) are **always** paired with explicit text labels and/or icons:
  - Budget `< 85%` → Cobalt bar + spent/remaining text.
  - Budget `85%–99%` → Amber bar + `Near limit` text.
  - Budget `> 100%` → Red bar + `Over budget` text.
  - Overdue / Due today bills → Red/Amber urgency text (`Overdue by 2 days`, `Due today`).
  - Expenses vs. Income → Explicit `-` / `+` signs plus semantic color.
- Maintain crisp text contrast in both Light and Dark themes.

## 5. Dual-Theme Integrity (Light, Dark & System)
- Every surface, border, icon, chart gridline, and SVG stroke uses semantic tokens defined in `src/index.css` — never hardcoded `#FFFFFF` or `#1A1B23` inside app components.
- Modal and sheet backdrops always use `bg-black/50 dark:bg-black/70` (never `bg-on-surface/*`, which inverts to bright light gray in Dark Mode).
- An inline synchronous `<script>` inside `index.html` applies `.dark` before the first paint so users never see a white flash when refreshing in Dark Mode.
- Printing (`@media print`) automatically restores white paper and dark ink so monthly statements look crisp regardless of screen theme.

## 6. Thumb-First Mobile Ergonomics
- Primary navigation sits in a fixed bottom tab bar on mobile and collapses cleanly into a persistent left sidebar on desktop (`lg:`).
- Key interactive controls maintain comfortable touch targets (≥ `40–48px` height/width).
- The floating **Voice Agent** button sits in the natural bottom-right thumb zone on Overview (`fixed right-4 bottom-20 lg:right-7 lg:bottom-7 z-40`), comfortably clearing the mobile bottom navigation bar.
- Mobile bottom sheets (like the Voice Agent) include a top drag handle and clean scrollable body so confirmation cards never overflow small viewports.

## 7. Protected Overview Quick Actions
- The manual quick-entry buttons on `SpendingOverviewPage`:
  - **Desktop:** `Expense / Income`
  - **Mobile:** `Add expense / Add income`
- These remain consistently positioned, visible, and untouched at the top of Overview so power users can always reach manual entry in one tap.

## 8. Purposeful, Restrained Motion
- Use fast GPU-composited transitions (`transform`, `opacity`) — never animate expensive layout properties (`width`, `height`, `top`, `left`) continuously.
- Inside the authenticated workspace, avoid distracting infinite ambient animations. Animate purposefully in response to user actions:
  - `NotchAlert` drop-in / lift-out + linear progress bar.
  - Real audio-reactive layered rings on the **Voice Orb** scaling directly with live microphone RMS volume.
  - Calm countdown bar during the final 3.5 seconds of silence before auto-close/auto-submit.
- Always honor `@media (prefers-reduced-motion: reduce)`.

## 9. User Trust, Safety & Confirm-Before-Save
- **Voice never auto-saves financial writes:** Every `add_transaction`, `create_category`, `update_budget`, and `add_recurring_bill` voice result opens an editable confirmation card before writing to Firestore.
- **Prevent silent wrong categorization:** If a spoken expense has no genuine matching category (e.g., *Tea ₹50* when only *Petrol* exists), default safely to **General** and present a clear one-tap **Create “[suggested category]” category** toggle — never silently pick `categories[0]`.
- **Undo over nag dialogs:** Deleting a transaction acts immediately with a floating **Undo** toast instead of a jarring browser `confirm()` popup.
- **High-friction destructive gates:** Permanent data wipes and account deletions use `ConfirmActionModal` requiring the user to type `DELETE` explicitly (never `window.alert` or `window.confirm`).
- **Dirty-state transparency:** `ProfilePage` tracks unsaved changes clearly with explicit `Discard` and `Save` actions.

## 10. Keyboard Accessibility & Power-User Speed
- `Cmd/Ctrl+K` opens `QuickJumpModal` from anywhere inside the authenticated app for instant keyboard navigation.
- Every modal, drawer, and sheet closes cleanly via `Escape` key or backdrop click.
- Interactive chart bars work identically with hover/click (desktop) and tap (mobile).

## 11. Tone & Microcopy Guidelines
- **Plain, human, concise:** Write *"No speech detected — closing in 3s"* or *"Allow microphone access and try again"* rather than technical error codes or stack traces.
- **No developer/system jargon in UI:** Never display telemetry, token counts, model IDs, or debug logs inside the user-facing app.
- **Region-aware examples:** Show realistic `INR`/`UPI` and multilingual examples (`"Chai 50 UPI"`, `"ચા ના 50 રૂપિયા"`) so first-time users immediately recognize what they can say or enter.
