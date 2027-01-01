# Google Drive Integration Setup

## Architecture (Split Authentication)

Server-side code in `lib/server/google-drive.ts` intentionally separates credentials by capability:

| Operation | Auth Method | Scope | Reason |
|---|---|---|---|
| Public image reads (`/api/media/[id]`) | **Service Account RS256 JWT** (Web Crypto `crypto.subtle`) | `drive.readonly` | Works reliably on Cloudflare Workers without OAuth refresh token expiry |
| Admin uploads (`/api/drive/upload`) | **User OAuth Refresh Token** | `drive.file` | Service Account has `storageQuota.limit: "0"` and read-only access on the current My Drive folder |
| Google Drive Picker (`/api/drive/picker-token`) | **User OAuth Refresh Token** | `drive.file` | Browser Picker must **never** receive a Service Account token |

## Required Server Secrets (Never Prefix with `NEXT_PUBLIC_`)

- `GOOGLE_SERVICE_ACCOUNT_JSON` — Single-line JSON key for `scyp-drive-reader`
  - In `.dev.vars`, wrap JSON in **single quotes** (`GOOGLE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'`) so `\n` escapes inside `private_key` are preserved.
  - In Cloudflare Workers, upload via `npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON`.
  - Keep the downloaded JSON file **outside** the Git repository.
- `GOOGLE_DRIVE_ROOT_FOLDER_ID` — Folder ID for `Y.P. Student Council`
- `GOOGLE_DRIVE_CLIENT_ID` — OAuth Web client ID (for uploads & Picker)
- `GOOGLE_DRIVE_CLIENT_SECRET` — OAuth Web client secret
- `GOOGLE_DRIVE_REFRESH_TOKEN` — Refresh token from authorized council Google account

## Public Browser Variables (For Picker Button)

- `NEXT_PUBLIC_GOOGLE_PICKER_API_KEY` — Restricted to site origins + Google Picker API
- `NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID` — Google Cloud project number

*(Note: `NEXT_PUBLIC_*` values are inlined at build time by Next.js.)*

## Approved Public Subfolders

Only images directly inside these subfolders under `GOOGLE_DRIVE_ROOT_FOLDER_ID` can be served by `/api/media/[id]`:

- `01 - Branding`
- `02 - Announcements`
- `03 - Organization`
- `04 - Projects`
- `05 - Gallery`
- `06 - Activities`
- `07 - Achievements`
- `08 - Policies`

Uploads enforce: active admin auth, allowed folder key, MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), magic-byte signature validation, and **10 MB** maximum size.

## Security Guarantees

- `/api/media/[id]` verifies **public folder membership before** checking MIME type or file size (prevents 415/413 metadata probing of private Drive files).
- Folder IDs are cached in memory per Worker isolate for 5 minutes (reduces Drive API calls to 2 per image on warm cache).
- Logs redact `client_secret`, `refresh_token`, `access_token`, `private_key`, `assertion`, `GOOGLE_SERVICE_ACCOUNT_JSON`, and `Bearer` tokens.

## Fixing Uploads (`invalid_client`) — Two Options

1. **Option A — Repair User OAuth:** Verify the OAuth Web Client in Google Cloud Console, regenerate `GOOGLE_DRIVE_CLIENT_SECRET` and `GOOGLE_DRIVE_REFRESH_TOKEN` (with scope `https://www.googleapis.com/auth/drive.file`), and update secrets in Cloudflare.
2. **Option B — Google Workspace Shared Drive:** If available, move the council folder to a Shared Drive, grant the Service Account **Content Manager**, and update upload logic to use Service Account auth (`supportsAllDrives=true` is already implemented). Do **not** move existing Drive files without authorization and backups.
