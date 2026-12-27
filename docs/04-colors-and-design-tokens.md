# 04 — Colors & Design Tokens

> Back to [Documentation Index](./README.md)

All visual tokens live in `src/index.css` using Tailwind CSS v4 `@theme` blocks and semantic CSS custom properties. Dark mode is class-based via:

```css
@custom-variant dark (&:where(.dark, .dark *));
```

This ensures every semantic utility (`bg-surface`, `text-on-surface`, `border-outline-variant`, `bg-primary`, etc.) automatically adapts between Light and Dark modes without duplicating component-level hex colors.

---

## 1. Brand & Semantic Palette

| Token | Light Mode (`:root`) | Dark Mode (`html.dark`) | Usage |
| --- | --- | --- | --- |
| `--color-primary` | `#0037B0` | `#82A6FF` | Primary cobalt accent, primary CTAs, active nav states, progress fills |
| `--color-on-primary` | `#FFFFFF` | `#0A1538` | Text & icons rendered on `primary` |
| `--color-primary-container` | `#1D4ED8` | `#9DB9FF` | Primary hover/active fills, emphasis accents |
| `--color-on-primary-container` | `#CAD3FF` | `#0D1B47` | Foreground on `primary-container` |
| `--color-primary-95` | `#EFEFFF` | `#1A2340` | Soft tinted active backgrounds, selected chips |
| `--color-primary-90` | `#DCE1FF` | `#25335E` | Focus rings, subtle accent borders |
| `--color-primary-40` | `#2151DA` | `#5B84F0` | Mid-tone cobalt accents & chart bars |
| `--color-primary-10` | `#001551` | `#D8E2FF` | High-contrast ink on `primary-95` |
| `--color-secondary` | `#4D5B94` | `#A9B6F0` | Secondary slate-blue accent |
| `--color-on-secondary` | `#FFFFFF` | `#15224E` | Foreground on `secondary` |
| `--color-secondary-container` | `#B0BEFE` | `#2D3B6E` | Secondary container tint |
| `--color-on-secondary-container` | `#3D4C83` | `#D5DEFF` | Foreground on `secondary-container` |
| `--color-success` | `#006C4E` | `#5EE0A8` | Income, positive net savings, paid/healthy states |
| `--color-on-success` | `#FFFFFF` | `#04291A` | Foreground on `success` |
| `--color-success-container` | `#87F8C9` | `#0F3B2A` | Soft success/income highlight surface |
| `--color-on-success-container` | `#002115` | `#9CF5CC` | Ink on `success-container` |
| `--color-warning` | `#9B4500` | `#FFB784` | Near-limit budgets (`85%–99%`), bills due soon |
| `--color-on-warning` | `#FFFFFF` | `#381800` | Foreground on `warning` |
| `--color-warning-container` | `#FFDBCA` | `#44230D` | Soft warning banner/highlight surface |
| `--color-on-warning-container` | `#331200` | `#FFDBCA` | Ink on `warning-container` |
| `--color-error` | `#BA1A1A` | `#FF897D` | Over-budget (`> 100%`), overdue bills, delete actions |
| `--color-on-error` | `#FFFFFF` | `#3B0907` | Foreground on `error` |
| `--color-error-container` | `#FFDAD6` | `#4A1917` | Soft error/destructive highlight surface |
| `--color-on-error-container` | `#93000A` | `#FFDAD6` | Ink on `error-container` |

---

## 2. Neutral Surfaces, Text & Borders

| Token | Light Mode (`:root`) | Dark Mode (`html.dark`) | Usage |
| --- | --- | --- | --- |
| `--color-background` | `#FAF8FF` | `#0F1117` | Root page canvas |
| `--color-on-background` | `#1A1B23` | `#ECEDF5` | Default text on page canvas |
| `--color-surface` | `#FAF8FF` | `#0F1117` | Base layout surface |
| `--color-surface-dim` | `#D9D9E5` | `#0A0C10` | Recessed contrast surfaces |
| `--color-surface-bright` | `#FAF8FF` | `#1E2230` | Elevated contrast surfaces |
| `--color-surface-container-lowest` | `#FFFFFF` | `#161922` | Cards, forms, modals, bottom sheets, statement paper |
| `--color-surface-container-low` | `#F3F2FE` | `#1B1F2B` | Nested fills, segmented controls, subtle panels |
| `--color-surface-container` | `#EDEDF9` | `#222636` | Loading skeletons, muted rows, inactive tracks |
| `--color-surface-container-high` | `#E8E7F3` | `#282D40` | Hover states on muted surfaces |
| `--color-surface-container-highest` | `#E2E1ED` | `#30364D` | Strongest neutral fill / subtle dividers |
| `--color-surface-variant` | `#E0E1F4` | `#25293A` | Variant surface fill |
| `--color-on-surface` | `#1A1B23` | `#ECEDF5` | Primary headings, body text, strong icons |
| `--color-on-surface-variant` | `#434655` | `#A7ABC0` | Secondary copy, labels, inline metadata |
| `--color-outline` | `#747686` | `#7D8299` | Placeholders, subtle icons, dashed chart lines |
| `--color-outline-variant` | `#C4C5D7` | `#32374D` | Hairline 1px borders & row dividers |
| `--color-inverse-surface` | `#2E3039` | `#E4E6F0` | Dark toast/tooltip surface in light mode (inverted in dark) |
| `--color-inverse-on-surface` | `#F0F0FB` | `#1A1B23` | Ink on `inverse-surface` |
| `--color-inverse-primary` | `#B7C4FF` | `#2F55C9` | Accent link/button on inverted surface |

### Browser Theme Color (`<meta name="theme-color">`)
- **Light mode:** `#0037B0` (also used in PWA manifest `theme_color`)
- **Dark mode:** `#0F1117`
- **PWA manifest `background_color`:** `#FAF8FF`

### Modal Scrim Convention
- Always use `bg-black/50 dark:bg-black/70` (optionally with `backdrop-blur-[2px]`) for modal and bottom-sheet backdrops.
- **Never** use `bg-on-surface/*`, because in Dark Mode `--color-on-surface` flips to light (`#ECEDF5`) and would turn the backdrop into a milky white veil.

---

## 3. Typography Scale

| Family Token | Font | Role |
| --- | --- | --- |
| `--font-display`, `--font-headline`, `--font-title`, `--font-body`, `--font-label` | `Inter` | All UI copy, headings, labels, buttons, navigation |
| `--font-mono` | `Spline Sans Mono` | Financial amounts, KPI readouts, chart tooltips, dates (`tabular-nums`) |

| Utility Class | Size | Line Height | Weight | Letter Spacing | Usage |
| --- | --- | --- | --- | --- | --- |
| `.text-display-lg` | `36px` | `44px` | `600` | `-0.5px` | Desktop hero / major KPI numbers |
| `.text-display-lg-mobile` | `28px` | `36px` | `600` | `-0.25px` | Mobile hero / primary totals |
| `.text-headline-lg` | `24px` | `32px` | `600` | `-0.25px` | Page titles |
| `.text-headline-md` | `20px` | `28px` | `600` | normal | Modal/sheet titles, section headers |
| `.text-title-lg` | `18px` | `26px` | `600` | normal | Card titles |
| `.text-title-md` | `16px` | `24px` | `600` | normal | Prominent row titles |
| `.text-body-md` | `14px` | `20px` | `400` | normal | Standard body text, table cells |
| `.text-body-sm` | `13px` | `18px` | `400` | normal | Helper text, muted descriptions |
| `.text-label-lg` | `14px` | `20px` | `600` | normal | Button labels, nav items |
| `.text-label-sm` | `12px` | `16px` | `500` | normal | Micro labels, chart axis ticks |
| `.text-mono-md` | `14px` | `20px` | `500` | normal | Inline financial figures |

---

## 4. Radius & Spacing Tokens

### Border Radius
| Token | Value | Typical Use |
| --- | --- | --- |
| `--radius-sm` | `6px` | Small inner tags, bar caps, checkboxes |
| `--radius-DEFAULT` | `8px` | Inputs, secondary buttons, dropdown items |
| `--radius-md` | `12px` | Interactive cards, panels, confirmation blocks |
| `--radius-lg` | `16px` | Major cards, modals, Voice Agent bottom sheet |
| `--radius-full` | `9999px` | Voice Orb rings, floating trigger, circular icon buttons |

### Spacing Scale
| Token | Value | Typical Use |
| --- | --- | --- |
| `--spacing-gutter-xs` | `4px` | Tight icon/label gap |
| `--spacing-gutter-sm` | `8px` | Inline action spacing |
| `--spacing-gutter-md` | `16px` | Standard card padding & mobile gutters |
| `--spacing-gutter-lg` | `24px` | Desktop grid gaps & panel padding |
| `--spacing-gutter-xl` | `32px` | Major layout gutters |
| `--spacing-section` | `40px` | Vertical rhythm between landing/page sections |
| `--spacing-page-margin` | `32px` | Desktop main content padding |

---

## 5. Motion Keyframes & Reduced Motion

Defined in `src/index.css` using GPU-composited properties (`transform`, `opacity`, `stroke-dashoffset`):

- **NotchAlert toasts:** `notch-drop-in` (`380ms` springy ease), `notch-lift-out` (`220ms`), `notch-progress` (`scaleX(1 → 0)`).
- **Landing page (`HomePage`) reveals:** `.motion-reveal` / `.motion-reveal-in` (`540ms`), `.motion-hero-in` (`620ms`), `.motion-bar`, `.motion-fill`, `.motion-line-draw` (`1100ms`), `.motion-float` (`6s`), `.motion-bar-live`, `.motion-dash-live`, `.motion-spin-slow`, `.motion-spin-reverse`, `.motion-row-sweep`, `.motion-scan-x`, `.motion-ring-breathe`.
- **Accessibility:** `@media (prefers-reduced-motion: reduce)` sets `scroll-behavior: auto` and forces all motion classes to `opacity: 1`, `transform: none`, `transition: none`, and `animation: none`.

---

## 6. Print Media Reset (`@media print`)

Even if the user prints a Monthly Statement while **Dark Mode** is active, `@media print` resets `:root, html.dark` to white paper tokens:

| Token | Print Value |
| --- | --- |
| `--color-primary` | `#0037B0` |
| `--color-on-primary` | `#FFFFFF` |
| `--color-background` / `--color-surface` / `--color-surface-container-lowest` | `#FFFFFF` |
| `--color-surface-container-low` | `#F3F2FE` |
| `--color-on-surface` | `#1A1B23` |
| `--color-on-surface-variant` | `#434655` |
| `--color-outline-variant` | `#C4C5D7` |
| `--color-success` | `#006C4E` |
| `--color-error` | `#BA1A1A` |

Also hides `aside`, `nav`, `header.print-hide`, and `.no-print`, strips outer borders/shadows from `.statement-paper`, applies `12mm` `@page` margin, and marks key blocks `.print-avoid-break` so rows don't split awkwardly across pages.
