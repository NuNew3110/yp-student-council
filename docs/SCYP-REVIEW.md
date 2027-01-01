# SCYP review on b0f1662

Cloud checkout incorporating v3. The seven local Antigravity files still require reconciliation on the Mac. No push or production change.

## Local checks

Run npm ci, npm run typecheck, npm run lint, npm run test:rules (Java required), npm run cf:build and npx wrangler dev --local --env preview. The rules suite includes mock API calls. Local browser checks used an isolated Next.js copy on port 3000 with a test auth adapter and Firestore Emulator demo-scyp-rules. Never connect that adapter to production. Browser observations are manual Playwright checks, not a committed E2E suite.

| Area | Observed in test copy |
|---|---|
| News and activities | Create, preview, hide, edit and delete each type. Future scheduling unverified. |
| Content | Text overrides created, edited and removed |
| Albums | CRUD and visibility using test image URLs |
| Policies | CRUD and visibility |
| Achievements | CRUD and visibility |
| Organization | Member CRUD and visibility. Four-column layout needs visual review with loaded styles. |
| Calendar | Event CRUD and visibility |
| FAQ | Category and question creation and deletion, question editing and visibility |
| Feedback | Anonymous submission, admin note, private draft policy without message or contact, deletion |
| Voting | Created open poll without roster. Two simulated Google school accounts on desktop and mobile confirmed, saw thanks and could not repeat. Count reached two. Closed and removed poll with retirement marker. |
| Settings | Branding color and test contact saved |
| Academic years | Added 2567 alongside 2569. The v4 header displays the admin year only. Archive choices are local to the mounted page. |
| Access | Non-admin denied on ten admin routes. Real school Google login unverified. |

Vote markers do not store choices. Simultaneous marker and public count changes may permit inference. Legacy UID-only records cannot establish email history for a different UID.

## v4 verification

- Restored the full v3 patch on b0f1662. Used an isolated copy for browser fixtures and the demo-scyp-rules emulator. No fixture code in this patch.
- API and Firestore tests 29/29, including the archive default when a later year exists. Typecheck and OpenNext passed. Lint reported 11 warnings, no errors. Wrangler dry-run for preview completed.
- Homepage at 414 CSS pixels with a simulated iPhone 11 in Chromium. The ticker moved from x=20–394 at 40px tall to x=0–414 at 30px tall. Frame scroll width fell from 425 to 414. Board stayed 372 × 139.5. All 11 mobile category links present. Verified static text with reduced motion.
- Desktop 1440px ticker x=0–1440 at 32px tall, frame scroll width 1440. Board stayed 1438 × 539.25. First category card dimensions unchanged on both.
- Admin UI changed active year from 2570 to 2569 alongside 2567. Even with a stale 2570 browser preference, the header followed 2569. Organization, past activities, gallery, policies and achievements each defaulted to 2569 and could independently display 2567 without changing the header.
- Opened all ten admin routes with mock admin and verified refusal with mock student. Rechecked news CRUD including unpublish and republish. Rechecked poll creation, mobile voting, confirmation, thank-you, used marker, close and deletion. Other CRUD rows above are from v3.
- The separate owner-only Site contains a static export of the homepage using sample data. It has no live backend. Live school OAuth, Google Drive, Vercel and Cloudflare preview remain outstanding.

## Optional managed image cleanup

Keep NEXT_PUBLIC_SCYP_MEDIA_CLEANUP and SCYP_MEDIA_CLEANUP false until verified in a disposable Shared Drive and a separate test Firebase project. Use matching Firestore rules. The browser flag enables transactional queueing and admin retries. The server flag marks new uploads and permits processing. Only supported editor image fields with local /api/media/ URLs are queued. There is no historical sweep.

Test a tagged image shared across two records. Replace one reference and verify retention. Remove the last reference and verify recoverable trash only for that image. Confirm Drive supports a strong ETag, conditional updates and trash permissions. Untagged, moved, directly shared or unverifiable files must remain. Mock tests cannot confirm Google behavior. Each scan reads up to 14 content collections with pagination, incurring reads and briefly blocking edits under a 90-second lease. Review Spark quotas before enabling. Keep the collection list and rules synchronized. External writers bypassing rules cannot be coordinated. Drive and Firestore do not provide one atomic transaction.

## Preview

The earlier Cloudflare build could not find .open-next/worker.js. OpenNext generated it locally. Wrangler preview dry run and local homepage browser checks returned HTTP 200 at widths 390 and 1400. Confirm production branch and preview commands on both hosting platforms before pushing a review branch. Live preview remains unverified.
