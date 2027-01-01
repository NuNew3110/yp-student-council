# Firebase Setup Guide

## Project Services Used

- **Firebase Authentication** — Google Sign-In (admins and verified `@yantakao.ac.th` student voters)
- **Cloud Firestore** — Primary database with client-side real-time `onSnapshot` listeners
- **Firebase Cloud Functions v2** (`asia-southeast1`, Node.js 20):
  - `castVote` (callable) — transactional anonymous vote recording
  - `getVoteStatus` (callable) — returns `{ hasVoted }` for the signed-in voter only
  - `deletePoll` (callable) — admin-only closed-poll and subcollection cleanup
  - `publishScheduledNews` (scheduled every 1 min, `Asia/Bangkok`)
  - `syncCalendarHolidays` (scheduled daily 03:20, `Asia/Bangkok`)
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

## Functions Build & Deploy

```bash
npm ci --prefix functions
npm run build --prefix functions
npm run test:voting-utils
# Production deploy (requires explicit approval):
# npx firebase deploy --only functions:castVote,functions:getVoteStatus,functions:deletePoll
# npx firebase deploy --only firestore:rules
```

## Automatic School Email Voting Verification

- `castVote`, `getVoteStatus`, and `firestore.rules` (`isSchoolStudent()`) automatically allow any user authenticated with **Google Sign-In** (`sign_in_provider === "google.com"`), `email_verified === true`, and an exact `@yantakao.ac.th` email address.
- Manual `eligibleVoters` whitelist management UI has been removed from Admin Voting. Existing legacy `eligibleVoters` documents remain protected (admin-only) and continue to be cleaned up by `deletePoll`.
- **Deploy order:** Deploy updated Cloud Functions and `firestore.rules` before or alongside the updated web UI so both use automatic verification consistently.
