# Security Guidelines

## Secrets & Credentials

- **Never commit** `.env.local`, `.dev.vars`, `.vercel/`, or any `*-service-account*.json` key file.
- **Move Service Account JSON files outside the repository directory** after uploading to Cloudflare Secrets.
- **Never prefix server secrets with `NEXT_PUBLIC_`.** Only Firebase public web config, `NEXT_PUBLIC_SITE_URL`, and domain-restricted Google Picker API Key/App ID may use `NEXT_PUBLIC_`.
- **Never log, echo, or return** raw secrets, private keys, JWT assertions, OAuth refresh/access tokens, or upstream provider error bodies.
- Rotate any credential immediately if exposed in chat, screenshots, logs, or Git history.

## Authentication & Authorization

- Admin routes are protected client-side (`AdminGate`), in Firestore (`firestore.rules` `isAdmin()` / `isSuperAdmin()`), and on server API routes (`verifyActiveAdmin()`).
- Voting requires a verified `@yantakao.ac.th` Google account on the poll's `eligibleVoters` subcollection.
- Vote submission and closed-poll deletion execute strictly inside Firebase Cloud Functions (`castVote`, `deletePoll`). Never permit direct client writes to vote totals or `voters/{uid}`.
- Never pass a Service Account token to browser-side code (including Google Drive Picker).

## Upload & Media Proxy Security

- Validate MIME allowlist (`JPEG`, `PNG`, `WebP`, `GIF`), actual file magic-byte signatures, and 10 MB maximum size.
- Verify public folder membership **before** checking MIME/size to prevent metadata probing of private Drive file IDs.
- Serve proxied media with `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, and `Cross-Origin-Resource-Policy: same-site`.

## HTTP Security Headers

Configured in `next.config.ts`:
- `Content-Security-Policy` (restrictive allowlist compatible with Firebase Auth, Google Picker, Google Fonts, and Stitch iframes)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN` (required for same-origin `StitchFrame` iframes)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

## Operational Rules

- Never weaken Firestore Security Rules to resolve client errors.
- Enable **Firebase App Check** (reCAPTCHA Enterprise) as a follow-up hardening step to reduce spam on public `feedback` submissions.
- Audit collaborators, authorized domains, and OAuth scopes at each academic-year handover.
