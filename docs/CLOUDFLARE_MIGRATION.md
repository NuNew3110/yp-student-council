# Cloudflare Workers migration (staging first)

This repository is prepared for a **separate Cloudflare Workers deployment** using the OpenNext adapter. The existing Vercel production site and the `main` branch are not changed by this migration branch.

## Why OpenNext

The application is Next.js 15 with App Router, server route handlers, Firebase browser SDK, and server-side Google Drive OAuth. Cloudflare's OpenNext adapter is the compatibility path for an existing Next.js application. This is not a static export; the Worker runs the Next.js server output.

## Files added

- `open-next.config.ts`: OpenNext Cloudflare adapter configuration.
- `wrangler.jsonc`: Worker entry point, static assets, Node.js compatibility, self-reference binding, and observability.
- `public/_headers`: long-lived caching for fingerprinted Next.js static assets.

## Cloudflare Workers Builds settings

Create a **new Worker** connected to this GitHub repository. Do not connect it to the production Vercel deployment and do not change Vercel settings.

Use:
- Production branch: `migration/cloudflare-workers` while testing (do not select `main` yet).
- Root directory: repository root.
- Build command:

```sh
npm install --no-save --package-lock=false @opennextjs/cloudflare@latest wrangler@latest && npx opennextjs-cloudflare build
```

- Deploy command:

```sh
npx wrangler deploy
```

- Preview command (if the setup screen asks for one):

```sh
npx opennextjs-cloudflare build && npx wrangler dev
```

The install command intentionally does not update `package.json` or `package-lock.json`; this keeps the existing Vercel/npm-ci build unchanged while the Cloudflare build is evaluated. Once the Worker has passed the compatibility checks, the adapter and Wrangler versions can be pinned in the normal dependency manifest and lockfile.

## Required runtime variables and secrets

Set these in the Cloudflare Worker settings (Variables and Secrets). Do not commit real values:

Public Firebase configuration (plain variables are okay; these are public browser config):
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

Google Drive OAuth (mark all as secrets):
- `GOOGLE_DRIVE_CLIENT_ID`
- `GOOGLE_DRIVE_CLIENT_SECRET`
- `GOOGLE_DRIVE_REFRESH_TOKEN`

The `NEXT_PUBLIC_*` values are embedded into browser bundles at build time. Add them to the **build environment** as well as the Worker runtime configuration. The Google Drive credentials are runtime secrets only and must never use a `NEXT_PUBLIC_` prefix.

If the Firebase Functions are called by the site, keep the existing Firebase project and deployed Functions in place. This migration does not move Firestore, Firebase Authentication, Cloud Functions, or Google Drive data into Cloudflare.

## Important compatibility checks before switching traffic

1. Run the Worker preview and verify all public routes, admin sign-in, Firestore reads/listeners, voting via the existing Firebase Function, calendar, and scheduled news.
2. Test Google Drive image reads and admin uploads. The API handlers currently use Node.js-compatible APIs such as `Buffer`; `nodejs_compat` is enabled, but real Worker tests are still required.
3. Check that server-only Google Drive secrets are available at runtime. Never expose them in client-side build variables.
4. Confirm OAuth redirect domains and Firebase Auth authorized domains include the temporary `workers.dev` hostname before testing sign-in.
5. Review Cloudflare Worker CPU/request limits and any external Google API quotas.
6. Confirm cache behavior and revalidation. The config has a self-reference binding; no R2 cache bucket is configured yet.
7. Do not switch the public domain or remove Vercel until all checks pass and a rollback plan is tested.

## Data and rollback

Cloudflare hosts only the web application. Firestore data, Firebase Auth users, Cloud Functions, and Google Drive files remain in their current services. Keep Vercel online as the rollback target until the Cloudflare version is verified end-to-end.

## Current status

Configuration files are staged on `migration/cloudflare-workers`. This does **not** mean a Worker has been deployed or that production traffic has moved.
