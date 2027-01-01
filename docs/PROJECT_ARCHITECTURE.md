# Project Architecture

Y.P. Student Council Website (`yp-student-council`) — โรงเรียนย่านตาขาวรัฐชนูปถัมภ์

## Overview

- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Runtime / Hosting:** Cloudflare Workers via `@opennextjs/cloudflare` and Wrangler (`wrangler.jsonc`)
- **Database & Auth:** Firebase Authentication (Google Sign-In) + Cloud Firestore (real-time `onSnapshot` listeners in the browser)
- **Trusted Backend Logic:** Next.js API routes on Workers (see [Spark voting](SPARK_VOTING.md))
- **Media Storage:** Google Drive API (server-side proxy `/api/media/[id]`) with optimized local fallback logo (`/images/council-logo.png`)

## Directory Map

| Path | Responsibility |
|---|---|
| `app/layout.tsx`, `app/globals.css` | Global layout, SEO `metadataBase`, Open Graph, shared CSS |
| `app/page.tsx`, `app/[slug]/page.tsx` | Public pages (native React for `/activities`, `/announcements`, `/feedback`; Stitch iframe wrapper for others) |
| `app/admin/[section]/page.tsx` | Admin dashboard routes protected by `AdminGate` |
| `app/api/media/[id]/route.ts` | Public read-only Google Drive image proxy (Service Account JWT) |
| `app/api/drive/upload/route.ts` | Admin-only image upload endpoint (Shared Drive service account or legacy OAuth, max 10 MB, MIME + magic bytes) |
| `app/api/drive/picker-token/route.ts` | Admin-only User OAuth token endpoint for Google Drive Picker |
| `app/api/calendar/holidays/route.ts` | Thai holiday feed API (Kapook primary) |
| `app/robots.ts`, `app/sitemap.ts` | SEO crawl directives and sitemap using `lib/site-config.ts` |
| `components/StitchFrame.tsx` | Single-active-iframe renderer syncing live Firestore data into `public/stitch/` |
| `components/Admin*Manager.tsx` | Admin CMS modules for news, voting, organization, pages, feedback, archive, branding, contact |
| `lib/firebase.ts` | Client-only Firebase init (long-polling Firestore for restrictive networks) |
| `lib/server/google-drive.ts` | Split-auth Drive client (Service Account RS256 Web Crypto reads; Shared Drive writes, OAuth Picker and legacy uploads) |
| `lib/site-config.ts` | Centralized `SITE_URL` (`NEXT_PUBLIC_SITE_URL`) and metadata constants |
| Legacy optional `functions/src/index.ts` | `castVote`, `deletePoll`, `getVoteStatus`, `publishScheduledNews`, `syncCalendarHolidays` |
| `firestore.rules`, `firestore.indexes.json` | Security rules and composite indexes |
| `public/stitch/` | Runtime HTML screens (stale external placeholders sanitized; `design-source/stitch/` preserves untouched originals) |
| `public/images/council-logo.png` | Optimized 256×256 transparent council logo fallback (89 KB) |
| `scripts/patch-firestore-exports.mjs` | `postinstall` script stripping Firestore's `node` export condition for Worker bundling |

## Data & Request Flow

1. **Public Pages:** Served as static/SSG HTML from Cloudflare Workers + Assets. Client components subscribe to Firestore via `onSnapshot` using public-read rules (`status == "published"` or `visible == true`).
2. **Images:** Stored in approved Google Drive folders and referenced as `/api/media/{fileId}`. Server validates folder membership **before** MIME/size checks and verifies image magic bytes.
3. **Admin Actions:** Verified client-side by `AdminGate` and server-side by `firestore.rules` (Firestore writes) or `verifyActiveAdmin()` (API routes).
4. **Voting:** The Firestore client writes an atomic batch checked by Security Rules. Students can read only their own participation markers. See [Spark voting](SPARK_VOTING.md).
5. **Custom Domain Readiness:** Update `NEXT_PUBLIC_SITE_URL` in build/runtime configuration and add the domain to Firebase Auth Authorized Domains and Google Cloud OAuth origins.

## Known Technical Debt

- `components/StitchFrame.tsx` is large (~2,850 lines); consider modularizing per page when migrating screens to native React.
- `components/AdminProjectsManager.tsx` is unused (`/admin/projects` redirects to `/admin/pages?tab=policies`).
- `scripts/patch-firestore-exports.mjs` mutates `node_modules/@firebase/firestore/package.json`; re-verify on every Firebase SDK upgrade.
- OpenNext incremental cache (KV/R2) is not configured yet for `revalidate` persistence across isolates.
