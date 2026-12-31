# 08 — Tech Stack, Environment & Deployment

> Back to [Documentation Index](./README.md)

Exact dependencies (sourced from `package.json`), environment variables (sourced from `.env.example`), scripts, and deployment checklists for both Node.js/Express and Vercel serverless hosting.

---

## 1. Core Technology Stack

### Runtime Dependencies
| Category | Package | Version | Why We Use It |
| --- | --- | --- | --- |
| **UI Library** | `react`, `react-dom` | `^19.0.1` | Fast, modern component UI with hooks & concurrent rendering. |
| **Icons** | `lucide-react` | `^0.546.0` | Crisp, lightweight stroke icons matching Clearflow's clean aesthetic. |
| **Auth & Database** | `firebase` | `^13.5.1` | Google Sign-In, Cloud Firestore real-time sync, IndexedDB offline caching. |
| **AI SDK** | `@google/genai` | `^2.4.0` | Interactions API (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) for Chat & Voice routing + Live API (`GEMINI_LIVE_MODEL`, default `gemini-3.5-transcribe-live`) for real-time audio transcription. |
| **Web Server** | `express` | `^4.21.2` | Dev/prod HTTP server hosting API routes, security headers, Vite middleware, and SPA fallback. |
| **WebSockets** | `ws` (+ `@types/ws`) | `^8.23.4` (`^8.18.2`) | Low-overhead bidirectional WebSocket bridge for `/api/live-transcribe`. |
| **PDF Export** | `jspdf`, `jspdf-autotable` | `^4.2.1`, `^5.0.9` | Client-side vector PDF monthly statement generation with zero file uploads. |
| **Env Loading** | `dotenv` | `^17.2.3` | Loads `.env` values cleanly in `server.ts`. |
| **Build & Styling** | `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite` | `^8.3.0`, `^6.1.1`, `^4.3.3` | Fast builds and Tailwind v4 CSS-first `@theme` / `@custom-variant dark` tokens. |
| **PWA** | `vite-plugin-pwa` | `^2.0.0` | Generates Web App Manifest & Workbox service worker for offline asset caching and installability. |
| **Linting & Rules** | `eslint`, `@firebase/eslint-plugin-security-rules` | `^10.17.0`, `^0.0.2` | Code quality linting and static security auditing of `firestore.rules`. |

### Dev Dependencies
| Package | Version | Purpose |
| --- | --- | --- |
| `typescript` | `^7.0.2` | Static type checking (`tsc --noEmit`). |
| `tsx` | `^4.21.0` | Runs `server.ts` directly in TypeScript during development. |
| `esbuild` | `^0.25.0` | Fast bundling helper. |
| `autoprefixer` | `^10.4.21` | CSS vendor prefix compatibility. |
| `@types/node` | `^22.14.0` | Node.js type definitions. |
| `@types/express` | `^4.17.21` | Express type definitions. |
| `@types/react`, `@types/react-dom` | `^19.3.0` | React 19 type definitions. |

### External Services & Fonts
- **Google Fonts:** `Inter` (UI) and `Spline Sans Mono` (tabular numeric amounts), cached locally via Workbox `CacheFirst`.
- **Firebase Console / Cloud Console:** Google Auth provider, Authorised Domains, Firestore database, and OAuth Consent Screen branding.

---

## 2. Environment Variables (`.env.example`)

Never commit real secrets. Set server-only keys only in your hosting platform's secret manager (never prefix private keys with `VITE_`).

| Variable | Scope | Required | Default / Example | Notes |
| --- | --- | --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Client (+ server token verify) | On Vercel / external hosts | `""` | Firebase Web App API key. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client | On Vercel / external hosts | `your-project.firebaseapp.com` | Authorized Firebase Auth domain. |
| `VITE_FIREBASE_PROJECT_ID` | Client | On Vercel / external hosts | `your-project-id` | Firebase project ID. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client | On Vercel / external hosts | `""` | Firebase storage bucket. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | On Vercel / external hosts | `""` | Firebase sender ID. |
| `VITE_FIREBASE_APP_ID` | Client | On Vercel / external hosts | `""` | Firebase web app ID. |
| `VITE_FIREBASE_DATABASE_ID` | Client | Optional | `""` | Named Firestore DB ID (omit for `(default)`). |
| `GEMINI_API_KEY` | **Server only** | Required for Chat & Voice | `MY_GEMINI_API_KEY` | Never expose to the client bundle. |
| `GEMINI_MODEL` | **Server only** | Optional | `gemini-3.5-flash-lite` | Text/routing model override for `/api/finance-chat` and `/api/parse-voice-entry`. |
| `GEMINI_LIVE_MODEL` | **Server only** | Optional | `gemini-3.5-transcribe-live` | Live transcription model override for WebSocket `/api/live-transcribe`. |
| `APP_URL` | Server / Platform | Optional | `MY_APP_URL` | Canonical deployed app URL. |

---

## 3. Common NPM Scripts (`package.json`)

```bash
npm run dev       # Starts Express + Vite middleware dev server + WS on port 3000 (tsx server.ts)
npm run build     # Compiles production Vite bundle + PWA service worker into dist/
npm run start     # Runs production Node.js server (node server.ts)
npm run preview   # Previews built static dist/ bundle via Vite
npm run lint      # Runs TypeScript type-check (tsc --noEmit)
npm run clean     # Deletes dist/ and server.js build outputs
```

---

## 4. Deployment Checklists

### Option A: Node.js / Cloud Run (Full Live Voice WebSocket)
1. Configure `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, `GEMINI_LIVE_MODEL`) plus Firebase config (`firebase-applet-config.json` or `VITE_FIREBASE_*`).
2. Run `npm run build`.
3. Start with `NODE_ENV=production npm run start` (listens on `0.0.0.0:$PORT`, defaults to `3000`).
4. Verify `GET /api/health` returns `{ "ok": true }`, and ensure WebSocket upgrades are enabled at `/api/live-transcribe`.
5. Add your production domain to **Firebase Authentication → Authorised domains**.

### Option B: Vercel (`vercel.json` + `api/*`)
1. Import repository in Vercel (auto-detects `framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`).
2. Add all `VITE_FIREBASE_*` vars and server-only `GEMINI_API_KEY` (plus optional `GEMINI_MODEL`) in **Project Settings → Environment Variables**.
3. Deploy — `api/finance-chat.ts` and `api/parse-voice-entry.ts` run as stateless serverless functions; live voice automatically uses browser `SpeechRecognition` with zero recording uploads.
4. Add your `*.vercel.app` (and custom) domain to **Firebase Authentication → Authorised domains**.
5. To display **Clearflow** instead of `<project>.firebaseapp.com` on the Google Sign-In chooser, configure **Firebase Authentication → Settings / Public-facing name** and verify Branding in **Google Cloud Console → Auth platform → Branding** (or attach a custom `authDomain`).

---

## 5. Browser & Device Compatibility

- **Desktop:** Chrome, Edge, Safari, Firefox (latest evergreen versions). Full `Cmd/Ctrl+K` shortcuts, sidebar layout, hover/click charts, and live microphone streaming.
- **Mobile:** Android Chrome & iOS Safari. Fixed bottom tab bar, touch-friendly controls, thumb-zone Voice Agent sheet, PWA install support (`beforeinstallprompt` on Android/Chrome, guided Share → Add to Home Screen modal on iOS).
- **Microphone permissions:** Required only when tapping the **Voice** button on Overview (`Permissions-Policy: camera=(), microphone=(self), geolocation=()`).
- **Fallback behavior:** On browsers lacking `WebSocket` live bridge support or `SpeechRecognition`, users receive a clear inline message while manual `QuickAddPage` entry works universally.
