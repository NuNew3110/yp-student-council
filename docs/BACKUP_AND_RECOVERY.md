# Backup and Recovery Guide

## Important Distinction

- **Git branches** back up **source code only** — NOT Firestore data or Google Drive images.
- **Admin Dashboard JSON Export** (`/admin/archive`) exports **top-level collections only** — it omits Firestore subcollections (`polls/*/voters`, `polls/*/eligibleVoters`) and Google Drive files.

## Backup Strategy

### 1. Firestore (Managed Export)
Schedule or run managed exports to a private, access-controlled Cloud Storage bucket (requires project owner permissions):
```bash
gcloud firestore export gs://<PRIVATE_BACKUP_BUCKET>/yp-sc-$(date +%Y-%m-%d) --project=yp-students-council
```
Periodically verify by restoring into a **separate non-production project** (never overwrite production during drills).

### 2. Google Drive Media
Maintain a periodic owner-controlled backup copy of the entire `Y.P. Student Council` folder (all subfolders `01 - Branding` through `08 - Policies`). Keep the optimized local fallback logo at `public/images/council-logo.png`.

### 3. Source Code & Configuration
- Keep all code reviewed on protected Git branches.
- Store an encrypted offline inventory of required environment variable **names** and rotation owners (never store plaintext secrets in Git or chat).

### 4. Cloudflare Deployment Versions
Cloudflare Workers retains previous deployed versions automatically. Inspect with `npx wrangler deployments list`.

## Recovery Procedures

| Incident | Recovery Action |
|---|---|
| Broken deployment | Run `npx wrangler rollback` (or revert via Cloudflare Dashboard Deployments), then inspect traces/logs |
| Accidental code regression | Revert the offending commit locally, verify all checks, redeploy with approval |
| Firestore data loss/corruption | Restore latest managed export into a staging project first, validate counts & subcollections, then coordinate targeted recovery |
| Firebase Auth / Admin lockout | Super Admin restores `adminMembers/{uid}.active = true` via Firebase Console |
| Google Drive read outage | Verify `GOOGLE_SERVICE_ACCOUNT_JSON` validity and folder sharing with `scyp-drive-reader`; local council logo fallback keeps site branding online |
| Google Drive upload outage (`invalid_client`) | Rotate/reissue User OAuth credentials or migrate to a Shared Drive (reads remain unaffected) |
| Bad config / secret | Re-upload corrected secret via `npx wrangler secret put <NAME>` and smoke-test `/api/media/[id]` |
