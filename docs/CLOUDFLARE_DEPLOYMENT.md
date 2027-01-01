# Cloudflare Workers Deployment Guide

This project deploys Next.js 15 to Cloudflare Workers using `@opennextjs/cloudflare` and Wrangler (`wrangler.jsonc`).

## Key Configuration Files

- `wrangler.jsonc` — Worker name (`yp-student-council-site`), `main: ".open-next/worker.js"`, `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`, `assets.html_handling: "none"` (prevents `307` redirects on `/stitch/*.html`), `observability.enabled: true`, `observability.traces.enabled: true`
- `open-next.config.ts` — OpenNext Cloudflare adapter configuration
- `next.config.ts` — Calls `initOpenNextCloudflareForDev()` and defines security headers

## Pre-Deployment Checklist

1. Run local checks:
   ```bash
   npm run build --prefix functions
   npm run test:voting-utils
   npm run test:rules
   npm run typecheck
   npm run lint
   npm run build
   npm run cf:build
   ```
2. Preview locally in `workerd`:
   ```bash
   npm run cf:preview
   ```
   *(Dashboard build command must be `npx opennextjs-cloudflare build` or `npm run cf:build` — NOT `npm run build` alone, otherwise `.open-next/worker.js` will not exist. Keep `"build": "next build"` in `package.json` because OpenNext invokes it internally.)*
3. Confirm secrets are configured in Cloudflare (names only — never print values):
   - `GOOGLE_SERVICE_ACCOUNT_JSON`
   - `GOOGLE_DRIVE_ROOT_FOLDER_ID`
   - `GOOGLE_DRIVE_CLIENT_ID`
   - `GOOGLE_DRIVE_CLIENT_SECRET`
   - `GOOGLE_DRIVE_REFRESH_TOKEN`
   - `NEXT_PUBLIC_FIREBASE_*` (available at build time too)
   - `NEXT_PUBLIC_SITE_URL` (set to custom domain when ready)
   - `NEXT_PUBLIC_GOOGLE_PICKER_API_KEY` & `NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID` (when enabling Picker)

## Deploying (Requires Explicit Authorization)

```bash
npx opennextjs-cloudflare deploy
```

## Updating Secrets

```bash
npx wrangler secret put <SECRET_NAME>
npx wrangler secret list   # lists names only
```

## Rollback

```bash
npx wrangler deployments list
npx wrangler rollback
```

## Future Custom Domain Transition

1. Attach the custom domain in Cloudflare Workers → Settings → Domains & Routes.
2. Set `NEXT_PUBLIC_SITE_URL` to `https://<your-domain>` and rebuild.
3. Add `<your-domain>` to Firebase Authentication Authorized Domains and Google Cloud OAuth/Picker origin restrictions.
4. Verify `/robots.txt`, `/sitemap.xml`, canonical tags, Google Sign-In, and `/api/media/[id]`.
