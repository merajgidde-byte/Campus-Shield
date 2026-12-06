# Security Notes & Operational Guidance (Phase 1)

This document summarizes the implemented security controls and required production operations for Campus Suspicious SMS Analyzer (Phase 1). Detailed audit findings remain in the private, gitignored `AUDIT.md` file and must never be committed to a public repository.

---

## 1. Secret Management
- All private API keys (`GEMINI_API_KEY`, `GOOGLE_SAFE_BROWSING_API_KEY`, `VIRUSTOTAL_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`) are read exclusively from server-side `process.env`.
- Zero private keys use `VITE_` prefixes or appear in client bundles.
- `.env*` and `AUDIT.md` are excluded in `.gitignore`.
- Rotate any key immediately if accidentally pasted into commits, screenshots, or logs.

## 2. Personal-Data Flow & Minimization
- **No SMS Persistence:** Submitted SMS text and sender IDs are processed transiently in memory and are never stored in a database, Redis, cookie, or localStorage.
- **Privacy-Safe Shared Caching (Upstash Redis):** Redis stores only (a) SHA-256 hashed IP/session rate-limit counters (`csa:rl:*`), (b) SHA-256 hashed sanitized verified URL reputation verdicts (`csa:urlrep:*`, 6h malicious, 1h clean — temporary API errors, timeouts, and unverified results are never cached), and (c) short provider cooldown flags (`csa:cooldown:*`). Raw SMS messages, OTPs, and sensitive URL query values are never cached.
- **No Analytics / Session Replay:** No third-party tracking scripts or session replay SDKs are loaded.
- **Outbound Minimization:**
  - `POST /api/analyze` sends only the submitted sender and message text to Gemini (`@google/genai` server-side). If Gemini hits quota or times out, the server transparently degrades to local deterministic Scam DNA and URL intelligence (`source: "local_fallback"`).
  - URL reputation checks query Google Safe Browsing v4 first (behind shared cache + singleflight deduplication) and invoke optional VirusTotal v3 only as a secondary fallback when Safe Browsing is unconfigured or unavailable, always passing normalized URLs with user-info credentials stripped and sensitive query parameters (`token`, `otp`, `key`, `auth`, `password`, `pin`, `session`, `upi`, `pa`, `sig`, `code`) redacted.
- **Log Redaction:** Server logs omit raw SMS bodies and pass metadata through `redactForLogs` to mask API keys, phone numbers, OTP-like codes, and sensitive query parameters.

## 3. Prompt Injection & Untrusted Output Defenses
- Submitted SMS text and sender values are wrapped inside per-request randomized boundary tags (`<UNTRUSTED_SMS_DATA_{nonce}>`) with explicit system instructions forbidding role changes, tool use, or secret disclosure.
- Gemini tool/function calling is disabled.
- All model JSON responses are validated via Zod (`GeminiModelOutputSchema`), clamped to integer `0–100`, restricted to the 11 allowed Scam DNA labels, and filtered so every `highlightedPhrases` entry and `scamDna.supportingText` quote is verified to be an exact verbatim substring of the original SMS.
- Deterministic signals enforce a scoring floor so prompt-injection text cannot coerce a clear scam into `"Low Risk"`.
- Frontend renders all output via safe React text nodes (`splitMessageIntoSegments`); zero `dangerouslySetInnerHTML` or `innerHTML` usage exists.

## 4. SSRF & URL Inspection Controls
- Only `http:` and `https:` schemes are accepted.
- Blocks `localhost`, `.localhost`, `.local`, `.internal`, cloud metadata hosts (`169.254.169.254`, `metadata.google.internal`), obfuscated numeric/hex/octal IPs, and all private/loopback/link-local/CGNAT/reserved IPv4 & IPv6 ranges (including IPv4-mapped IPv6 `::ffff:127.0.0.1`).
- Resolves DNS before outbound inspection and rejects domains resolving to any non-public IP.
- Redirect following is disabled by default (`ENABLE_SAFE_REDIRECT_RESOLUTION="false"`) so untrusted destinations remain unfollowed and explicitly labeled `Unverified`. When enabled, every redirect hop is re-validated via DNS + IP check with a 3-hop cap and 4-second timeout.
- Extracted URLs are rendered as non-clickable monospace text in the UI to prevent accidental phishing navigation.

## 5. Production Operations Checklist (Owner Action Required)
Before public launch on Vercel:
1. Set `ALLOWED_ORIGINS` to the exact production and approved preview HTTPS origins (never `*`).
2. Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so rate limits are shared durably across Vercel serverless instances.
3. Set `TRUST_PROXY="true"` on Vercel/Cloud Run so client IP extraction uses platform-verified forwarding headers.
4. Set Gemini API budget/quota alerts in Google Cloud / AI Studio console and keep a backup project ready for booth demos.
5. Note: AI-assisted reviews are not a substitute for a qualified human penetration test. Re-run security checks whenever dependencies, routes, or hosting configuration change.
