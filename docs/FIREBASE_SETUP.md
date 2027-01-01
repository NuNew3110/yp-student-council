# Firebase Setup Guide

## Project Services Used

- **Firebase Authentication** — Google Sign-In (admins and verified `@yantakao.ac.th` student voters)
- **Cloud Firestore** — Primary database with client-side real-time `onSnapshot` listeners
- **Voting** uses a client batch validated by Firestore Rules. See [Spark voting](SPARK_VOTING.md).
- **Not used:** Firebase Storage (media lives in Google Drive)

## Required Web Environment Variables

Configure these in `.env.local`, `.dev.vars`, and Cloudflare build/runtime settings (never hardcode values in source):

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

## Authorized Domains Checklist

In **Firebase Console → Authentication → Settings → Authorized domains**, ensure:
- `localhost` (local dev/preview)
- Current Cloudflare Workers URL (`yp-student-council-site.0614970249za.workers.dev`)
- Future custom domain (once provisioned)

## Admin Roster (`adminMembers/{uid}`)

- Document ID = Firebase Auth UID of the administrator
- Fields: `email` (string), `role` (`"editor"` or `"superadmin"`), `active` (`true` to enable)
- Only `superadmin` accounts may list or modify `adminMembers` (and cannot delete/update their own record).

## Firestore Rules & Indexes

1. Always test local changes first:
   ```bash
   npm run test:rules
   ```
2. Do **not** weaken rules to fix UI errors.
3. Deploy rules/indexes only with explicit production approval:
   ```bash
   npx firebase deploy --only firestore:rules,firestore:indexes
   ```

## Legacy backend

The functions directory is retained for reference and utility tests only.
Do not deploy its callables or schedulers for the Spark workflow.
