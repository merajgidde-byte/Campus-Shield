# Campus Suspicious SMS Analyzer — Phase 1 (Web Application & Server API)

**Institution:** REVA University · School of CSE (AIML/AIDS)  
**Event:** Campus Developer Summit 2026 · Domain 09: Campus Safety & Digital Awareness  
**Team:** Team 41

Campus Suspicious SMS Analyzer is an educational digital-safety web application that helps students and campus communities inspect suspicious SMS and chat messages with evidence-backed **Scam DNA**, Indian **TRAI sender header** context, **SSRF-protected URL Intelligence**, a deduplicated **Combined Investigation Verdict**, and India-specific safe next steps.

> **Educational Scope & Disclaimer:** Risk scores are explainable heuristic and AI-assisted estimates—not mathematical probabilities of fraud. This tool cannot guarantee fraud detection and is not an emergency-response service or a substitute for official verification. For active Indian cyber fraud, dial **1930** or report at **https://cybercrime.gov.in**.

---

## Architecture Overview (Phase 1 Only)

- **Frontend:** React 19 + TypeScript + Tailwind CSS v4 (Vite SPA)
- **Four Application Views:**
  1. **SMS Analyzer** (home view, with 4 zero-API local Indian demo presets and all 5 analysis sections rendered inline below the input)
  2. **My Messages** (honest browser SMS-sandbox explanation + clipboard import & manual fallback)
  3. **Get the App** (offline-capable mobile-web QR code + non-secret `VITE_APK_DOWNLOAD_URL` slot for Phase 2)
  4. **Safety Guide** (TRAI `-S`/`-T`/`-P`/`-G` reference, student scam patterns, Indian reporting channels, workflow, and Team 41 credits)
- **Server-Side API (Dual Runtime):**
  - Shared hardened pipeline in `/server/lib/*`
  - Express full-stack server (`/server.ts`) for local development and AI Studio preview (port `3000`)
  - Vercel Serverless Functions (`/api/analyze.ts`, `/api/verify-url.ts`, `/api/health.ts`) + `vercel.json`
- **No Unnecessary Persistence:** No user accounts, login, payments, analytics, or SMS database storage.

---

## Local Development Setup

```bash
npm install
cp .env.example .env
# Add your server-side GEMINI_API_KEY to .env (never commit .env)
npm run dev
```

The app runs on `http://localhost:3000`.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite dev server on port 3000 |
| `npm run build` | Builds production frontend bundle into `dist/` |
| `npm run start` | Runs `server.ts` serving `dist/` and `/api/*` |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Runs automated test suite (`tsx --test tests/*.test.ts`) |

---

## Environment Variables (Names Only)

Configure secrets only on the server (AI Studio Secrets panel or Vercel Project Settings → Environment Variables). Never expose private keys with `VITE_`.

### Server-Only Variables
- `GEMINI_API_KEY` *(required for live custom SMS analysis)*
- `GEMINI_MODEL` *(optional; defaults to `gemini-3.1-flash-lite`)*
- `GOOGLE_SAFE_BROWSING_API_KEY` *(optional; enables Safe Browsing v4 URL reputation)*
- `VIRUSTOTAL_API_KEY` *(optional; enables VirusTotal v3 URL reputation)*
- `UPSTASH_REDIS_REST_URL` *(recommended on Vercel for shared durable rate limiting)*
- `UPSTASH_REDIS_REST_TOKEN` *(paired with `UPSTASH_REDIS_REST_URL`)*
- `ALLOWED_ORIGINS` *(comma-separated allowed CORS origins for production & preview)*
- `TRUST_PROXY` *(set `"true"` only behind trusted reverse proxies like Vercel/Cloud Run)*
- `ENABLE_SAFE_REDIRECT_RESOLUTION` *(optional `"true"` to allow SSRF-validated HEAD redirect inspection; defaults to `"false"`)*

### Public Non-Secret Deployment Setting
- `VITE_APK_DOWNLOAD_URL` *(optional HTTPS GitHub Release URL for the Phase 2 Android APK; leave blank until published)*

---

## API Contract & Security Docs

- Full frozen Phase 1 API specification for Phase 2 React Native integration: **[API_CONTRACT.md](./API_CONTRACT.md)**
- Security architecture & operational checklist: **[SECURITY_NOTES.md](./SECURITY_NOTES.md)**

---

## GitHub & Vercel Deployment Checklist

1. Confirm `.env` and `AUDIT.md` are gitignored and absent from `git status` and commit history.
2. Push repository to GitHub.
3. Import project into Vercel:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Configure Vercel server-side Environment Variables (`GEMINI_API_KEY`, `GEMINI_MODEL`, `ALLOWED_ORIGINS`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and optional `GOOGLE_SAFE_BROWSING_API_KEY` / `VIRUSTOTAL_API_KEY`).
5. Deploy and verify:
   - `GET /api/health` returns `{ "status": "ok", "apiVersion": "1.0" }`
   - All 4 presets load with zero network requests in DevTools Network tab
   - Custom SMS analysis succeeds and rate limiting returns `429` with `Retry-After`
   - Unconfigured URL reputation honestly displays `"URL verification currently unavailable. This link has not been verified."`
   - Security headers (`X-Content-Type-Options`, `Strict-Transport-Security`, `Referrer-Policy`) are present on live responses
6. Freeze and share the deployed HTTPS origin and `API_CONTRACT.md` before starting Phase 2 (separate React Native Android repository).
