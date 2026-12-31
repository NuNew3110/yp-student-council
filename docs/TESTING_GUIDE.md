# Testing Guide

## Required Local Checks

```bash
npm run typecheck                  # TypeScript strict check
npm run lint                       # ESLint (ignores .open-next and .wrangler)
npm run test:voting-utils          # Voting tally & school email unit tests
npm run test:rules                 # Firestore security rules emulator tests (requires Java)
npm run build                      # Next.js 15 production build
npm run build --prefix functions   # Firebase Cloud Functions TypeScript build
npx opennextjs-cloudflare build    # OpenNext Cloudflare Worker bundle build
```

*Note:* `firebase-tools` warns that JDK 25+ will be required in `firebase-tools@16` (current local tests run cleanly on JDK 21).

## Local Cloudflare Workers Preview

```bash
npx opennextjs-cloudflare preview
```

To test Service Account Drive reads locally without modifying `.dev.vars`, pass a temporary `0600` env file containing single-quoted `GOOGLE_SERVICE_ACCOUNT_JSON='...'` to `wrangler dev --env-file <path>`, and delete the temporary file immediately afterward.

### Endpoint Smoke Checks
- `GET /` and all public routes → `200`, zero console errors, zero horizontal overflow (desktop `1280×800`, mobile `390×844`)
- `GET /favicon.ico` → `200`
- `GET /robots.txt` and `GET /sitemap.xml` → `200`
- `GET /stitch/home/desktop.html` → `200` (no `307` redirect)
- `GET /api/calendar/holidays` → `200` with holiday array
- `GET /api/media/1er-mIOVjavGJe5LRSGp74pKYb2--HyVP` → `200 image/png` with `nosniff` and `corp: same-site`
- `GET /api/media/abc` → `404`
- `GET /api/media/11-tid9Bkdoktk_YWF-mIlilA36SC6xLs` (folder outside allowed public folders) → `404` (no 415/413 metadata leak)
- `POST /api/drive/picker-token` (no auth / invalid token) → `401`
- `POST /api/drive/upload` (no auth / invalid token) → `403`; >10 MB → `413`

## Voting Safety Rule

**Never test voting with real production votes.** Use the Firestore Emulator (`npm run test:rules`), unit tests (`npm run test:voting-utils`), or a dedicated non-production Firebase project.

## Reporting Convention

Always label every check as one of: `PASSED`, `FAILED`, `NOT TESTED`, or `BLOCKED`, separating local verification from live production verification.
