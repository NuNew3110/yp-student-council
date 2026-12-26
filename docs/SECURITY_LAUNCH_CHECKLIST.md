# Security and Launch Verification Checklist

Use this checklist before merging the security-hardening work into `main` or promoting it to production. Record the operator, date, environment, evidence link, and result for every item. Never place credentials, refresh tokens, student records, or backup contents in this file or in GitHub issues.

## 1. Repository and source control
- [ ] Confirm repository visibility is appropriate for school operations. If internal school information or student data is present, restrict repository access.
- [ ] Review current collaborators, deploy keys, GitHub Actions secrets, and Vercel team/project access; remove access that is no longer required.
- [ ] Enable branch protection for `main`: require pull requests, required CI checks, and prevent force pushes/deletion.
- [ ] Review the full Git history and rotate any credential that may have been committed. A clean current tree does not prove secrets were never committed.

## 2. Firestore backup and restore drill
- [ ] Create a managed Firestore export to a private, access-controlled Cloud Storage bucket using the project owner's approved Google Cloud process.
- [ ] Confirm the export completed and record its operation ID, timestamp, database, and bucket path (do not publish the path if it is sensitive).
- [ ] Include subcollections and verify that poll `voters` and `eligibleVoters` data are included.
- [ ] Restore the export into a separate non-production Firebase project/database.
- [ ] Verify document counts, representative documents, subcollections, and application compatibility in the restore target.
- [ ] Document recovery time and any missing data. Do not test restore by overwriting production.

## 3. Google Drive media backup and access
- [ ] Inventory the configured public media folders and confirm every file is intended for public website display.
- [ ] Move private or mixed-use files out of those folders; use separate private folders for internal documents.
- [ ] Create a separate Drive backup/copy using an approved owner-controlled location.
- [ ] Verify that the application OAuth account has only the Drive access needed for the media workflow.
- [ ] Test upload and public media retrieval with valid images, incorrect MIME/signature, oversized files, unsupported types, and IDs outside approved folders.

## 4. Authentication and administration
- [ ] Verify sign-in, sign-out, expired session, revoked session, and account-switch behavior.
- [ ] Verify inactive admins are denied and active admins can access only their permitted modules.
- [ ] Verify super-admin-only account management and that no client can grant itself admin access.
- [ ] Verify unauthorized API requests are rejected before file parsing or provider operations.
- [ ] Review admin access logs and ensure sensitive student data is not exposed in client logs or error messages.

## 5. Voting
- [ ] Verify school-domain and verified-email requirements.
- [ ] Verify eligibility, poll visibility/status, and opening/closing date boundaries.
- [ ] Verify one vote per eligible account under concurrent submissions.
- [ ] Verify clients cannot create voter markers or change vote tallies directly.
- [ ] Verify the participation marker does not reveal the selected option.
- [ ] Verify poll deletion/cleanup behavior and recovery expectations in a test project.

## 6. Public website, calendar, and scheduled content
- [ ] Visit every public route at desktop and mobile widths; verify navigation, images, empty states, and error states.
- [ ] Test refresh, back/forward navigation, tab restore, and reduced-motion preferences.
- [ ] Confirm no page content becomes invisible when JavaScript animations or observers fail.
- [ ] Verify calendar holiday source failures, duplicate events, manual overrides, timezone boundaries, and stale-data behavior.
- [ ] Verify scheduled news publication and timezone behavior with test records.
- [ ] Check keyboard navigation, focus visibility, labels, contrast, and basic screen-reader announcements.

## 7. Release gate
- [ ] Latest GitHub Actions checks pass, including lint, TypeScript, Firestore Rules tests, Next.js build, Functions build, and voting utility tests.
- [ ] Vercel Preview is Ready and smoke-tested.
- [ ] No unresolved Critical/High security findings remain.
- [ ] Backup and restore drill is complete.
- [ ] Production owner approves data exposure, access, and release.
- [ ] Merge the reviewed PR and verify the resulting production deployment before announcing launch.

## Important scope notes
- The source-code backup branch is not a Firestore or Drive backup.
- The admin JSON export is not a full backup: it omits Firestore subcollections such as poll voter/eligibility records and does not copy Google Drive media.
- A successful build or Preview deployment does not prove production authentication, scheduled jobs, third-party credentials, backups, or restore procedures work.
