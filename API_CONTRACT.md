# Campus Suspicious SMS Analyzer — API Contract (Phase 1 Frozen v1.0)

This document defines the stable HTTP API contract exposed by the Phase 1 web backend for consumption by the website and the separate Phase 2 React Native Android application.

- **API Version:** `1.0`
- **Transport:** HTTPS only in production
- **Content-Type:** `application/json; charset=utf-8`
- **Authentication:** None in Phase 1 (public educational utility protected by strict validation, CORS allowlisting, and rate limits)

---

## 1. Endpoints Overview

| Method | Path | Purpose | Rate Limit (per IP + Session) | Max Request Body |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Service readiness check | N/A | N/A |
| `POST` | `/api/analyze` | Full 4-stage hybrid SMS analysis | 20 requests / 10 min | 16 KB |
| `POST` | `/api/verify-url` | Single-URL SSRF-safe inspection & reputation retry | 30 requests / 10 min | 4 KB |

All API responses set:
- `Cache-Control: no-store, max-age=0`
- `X-Correlation-Id: <uuid>` (on `/api/analyze` and `/api/verify-url`)
- `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

Optional client header:
- `X-Client-Session`: Anonymous ephemeral session identifier (`^[a-zA-Z0-9_-]{8,64}$`) used alongside server-observed IP for rate-limit scoping.

---

## 2. `GET /api/health`

### Response `200 OK`
```json
{
  "status": "ok",
  "apiVersion": "1.0",
  "integrations": {
    "gemini": { "status": "configured", "model": "gemini-3.1-flash-lite" },
    "safeBrowsing": { "status": "configured" },
    "virusTotal": { "status": "skipped" },
    "upstashRedis": { "status": "connected" }
  }
}
```
*(No API keys, tokens, URLs, or internal diagnostics are exposed by `/api/health`.)*

---

## 3. `POST /api/analyze`

### Request Body
```json
{
  "sender": "+91 9820411920",
  "message": "URGENT: Your SBI YONO account will be suspended today due to incomplete PAN KYC. Update immediately at http://bit.ly/sbi-kyc99 to avoid permanent block.",
  "verifyUrls": true
}
```

#### Field Constraints
- `sender` *(string, optional, default `""`)*: Max `64` characters after trimming.
- `message` *(string, required)*: `1` to `2000` characters after trimming.
- `verifyUrls` *(boolean, optional, default `true`)*: Enables server-side URL reputation lookup when providers are configured.

### Response `200 OK`
```json
{
  "apiVersion": "1.0",
  "source": "live_hybrid",
  "fallbackNotice": "(omitted in normal live_hybrid mode; present only when source is local_fallback)",
  "analyzedAt": "2026-12-05T12:00:00.000Z",
  "sender": "+91 9820411920",
  "message": "URGENT: Your SBI YONO account...",
  "riskLevel": "High Risk",
  "riskScore": 92,
  "highlightedPhrases": ["URGENT", "incomplete PAN KYC", "http://bit.ly/sbi-kyc99"],
  "redFlags": ["..."],
  "explanation": "2-3 plain-language sentences...",
  "safeNextStep": "Do not tap the link...",
  "senderAnalysis": {
    "rawSender": "+91 9820411920",
    "headerType": "Personal 10-Digit Mobile",
    "suffixCode": null,
    "notes": ["..."],
    "riskIndicators": ["..."]
  },
  "scamDna": [
    {
      "technique": "KYC / Account Suspension Threat",
      "status": "Detected",
      "supportingText": "incomplete PAN KYC",
      "whySuspicious": "...",
      "potentialImpact": "..."
    }
  ],
  "urlIntelligence": [
    {
      "id": "url-a1b2c3d4e5",
      "originalUrl": "http://bit.ly/sbi-kyc99",
      "displayUrl": "http://bit.ly/sbi-kyc99",
      "domain": "bit.ly",
      "protocol": "http:",
      "structureSummary": "HTTP (unencrypted) · Host bit.ly · Path /sbi-kyc99",
      "isShortened": true,
      "shortenerProvider": "Bitly (bit.ly)",
      "httpsAvailable": false,
      "reputationResult": "URL verification currently unavailable. This link has not been verified.",
      "reputationProvider": null,
      "brandImpersonationSignal": "URL path references SBI / YONO while hosted on a URL shortener (bit.ly) rather than an official domain.",
      "redirectDestination": null,
      "redirectStatus": "unverified",
      "threatClassification": "Suspicious",
      "verificationState": "not_configured",
      "statusMessage": "URL verification currently unavailable. This link has not been verified.",
      "retryable": true,
      "fromCache": false,
      "localSignals": ["Uses unencrypted HTTP transport instead of HTTPS."]
    }
  ],
  "combinedVerdict": {
    "classification": "High Risk",
    "riskScore": 92,
    "keyReasons": ["..."],
    "signalBreakdown": {
      "deterministicIndicators": 3,
      "scamDnaTechniques": 3,
      "urlSignals": 2,
      "senderSignals": 1,
      "deduplicatedTriggers": 5
    },
    "verificationLimitations": ["..."]
  },
  "safetyActions": [
    {
      "title": "...",
      "detail": "...",
      "category": "immediate"
    }
  ],
  "disclaimer": "Risk score is an explainable heuristic and AI model estimate, not a mathematical probability of fraud..."
}
```

#### Strict Enum Contracts
- `riskLevel` / `combinedVerdict.classification`: `"High Risk" | "Medium Risk" | "Low Risk"`
- `riskScore`: Integer `0`–`100`
- `scamDna[].technique` (11 allowed labels only; unsupported techniques are omitted):
  - `Authority Impersonation`
  - `Brand Impersonation`
  - `False Urgency`
  - `Financial Manipulation`
  - `Credential Harvesting`
  - `OTP / PIN Solicitation`
  - `Upfront Payment Fraud`
  - `Fake Internship Recruitment`
  - `KYC / Account Suspension Threat`
  - `Fake University Notification`
  - `Prize / Reward Manipulation`
- `urlIntelligence[].threatClassification`: `"Malicious" | "Suspicious" | "Unverified" | "No Known Threat Detected"`
- `urlIntelligence[].verificationState`: `"verified" | "unavailable" | "not_configured" | "blocked_ssrf"`

---

## 4. `POST /api/verify-url`

### Request Body
```json
{
  "url": "https://tinyurl.com/intern-reg26"
}
```

### Response `200 OK`
```json
{
  "apiVersion": "1.0",
  "urlIntelligence": { "...": "UrlIntelligenceItem" }
}
```

---

## 5. Error Response Contract

All `4xx` / `5xx` API errors follow this consistent shape without exposing stack traces, provider keys, or raw submitted SMS text:

```json
{
  "apiVersion": "1.0",
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many analysis requests. Please wait before trying again.",
    "correlationId": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "retryable": true,
    "retryAfterSeconds": 120
  }
}
```

| HTTP Status | Error Code | Meaning |
| --- | --- | --- |
| `400` | `INVALID_JSON` / `EMPTY_BODY` / `VALIDATION_ERROR` | Malformed JSON or input failed schema bounds |
| `403` | `CORS_FORBIDDEN` | Request `Origin` is not in `ALLOWED_ORIGINS` |
| `405` | `METHOD_NOT_ALLOWED` | Unsupported HTTP verb |
| `413` | `PAYLOAD_TOO_LARGE` | Request body exceeded byte limit |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` is not `application/json` |
| `429` | `RATE_LIMITED` / `GEMINI_RATE_LIMITED` | Rate limit or AI quota exceeded (`Retry-After` header included) |
| `502` | `GEMINI_INVALID_OUTPUT` / `GEMINI_PROVIDER_ERROR` | Upstream provider failure or invalid structured output |
| `503` | `GEMINI_NOT_CONFIGURED` / `GEMINI_INVALID_MODEL` | Server missing `GEMINI_API_KEY` or configured model unavailable |
| `504` | `GEMINI_TIMEOUT` | Upstream AI request timed out |

---

## 6. Phase 2 WebView Compatibility Hook

When the Phase 2 React Native WebView loads the deployed Phase 1 website, injecting `window.isNativeAndroidApp = true` before execution activates the native-mode presentation guards on **Get the App** (displays `"Android Native Mode Active — On-Device SMS Masking Enabled"` and hides APK download QR) and **My Messages**.
