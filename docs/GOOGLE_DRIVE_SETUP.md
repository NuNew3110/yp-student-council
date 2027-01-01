# Google Drive Integration Setup

## Architecture (Split Authentication)

Server-side code in `lib/server/google-drive.ts` intentionally separates credentials by capability:

| Operation | Auth Method | Scope | Reason |
|---|---|---|---|
| Public image reads (`/api/media/[id]`) | **Service Account RS256 JWT** (Web Crypto `crypto.subtle`) | `drive.readonly` | Works reliably on Cloudflare Workers without OAuth refresh token expiry |
| Shared Drive uploads (`/api/drive/upload`) | Service Account | `drive` | Requires writable root on configured Shared Drive |
| Legacy My Drive uploads | **User OAuth Refresh Token** | `drive.file` | Service Account has `storageQuota.limit: "0"` and read-only access on the current My Drive folder |
| Google Drive Picker (`/api/drive/picker-token`) | **User OAuth Refresh Token** | `drive.file` | Browser Picker must **never** receive a Service Account token |

## Required Server Secrets (Never Prefix with `NEXT_PUBLIC_`)

- `GOOGLE_SERVICE_ACCOUNT_JSON` — Single-line JSON key for `scyp-drive-reader`
  - In `.dev.vars`, wrap JSON in **single quotes** (`GOOGLE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'`) so `\n` escapes inside `private_key` are preserved.
  - In Cloudflare Workers, upload via `npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON`.
  - Keep the downloaded JSON file **outside** the Git repository.
- `GOOGLE_DRIVE_ROOT_FOLDER_ID` — Folder ID for `Y.P. Student Council`
- `GOOGLE_DRIVE_CLIENT_ID` — OAuth Web client ID (for legacy uploads & Picker)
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

## Shared Drive setup

Set server-only `GOOGLE_DRIVE_SHARED_DRIVE_ID` to the Workspace Shared Drive ID and
`GOOGLE_DRIVE_ROOT_FOLDER_ID` to a dedicated council folder **inside** that drive.
Use an isolated service account with Content Manager access limited to the intended folder.
The full Drive scope is needed for existing folders. Reads use a separate read-only token.
A missing secret, wrong drive, trashed folder or denied write fails the upload without retrying as the OAuth user.
Set GOOGLE_DRIVE_UPLOAD_MODE=service_account to prohibit fallback. In auto mode a configured Shared Drive ID requires a service account. Without a folder ID the drive root is used, so prefer an explicit restricted folder. Legacy personal folders can use OAuth only without a Shared Drive ID. Never configure oauth mode with a Shared Drive ID. Picker always needs its own user OAuth credentials.

Before cutover, verify existing media IDs and approved parent folders in a staging copy.
Changing the root changes the public allowlist. Do not move or delete real media as part of this patch.
In a non-production preview, sign in as an active admin, upload a disposable image, check the returned
`/api/media/<id>` URL, and verify that an unrelated private file returns 404.
