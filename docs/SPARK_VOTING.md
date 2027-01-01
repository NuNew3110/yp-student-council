# Voting on Firebase Spark

The browser uses Firebase Auth and a Firestore writeBatch in lib/voting.ts.
No voting API, service account, Cloud Functions or additional secret is required.
Use the matching Firestore Rules with the web client. Old rules deny these writes.
Any previously deployed privileged callable functions must be checked separately before rollout.
This change does not activate or disable existing cloud services.

## Invariants

- Only a Google sign-in with a verified @yantakao.ac.th email may cast a vote.
- Rules check an open, visible poll and server request time in [startAtTs, endAtTs).
  A legacy time string with no timestamp blocks voting. Use the existing admin timestamp
  migration in a test project before enabling polls with legacy dates.
- The batch creates two immutable markers containing only a fixed used flag, one for the
  UID and one keyed by SHA-256 of the poll ID, a colon and the lowercase school email.
  This prevents repeat use even with a new UID. A legacy UID-only marker still blocks its UID.
  Existing markers cannot provide email deduplication retroactively after a UID change.
- A single numeric option count and the total each increase by one. Rules check membership
  of the changed key using bounded list partitioning. No last-choice field is needed.
  The client echoes unchanged options to reject stale ballot ordering. Check legacy counts
  for keys based on option names before cutover. Use numeric index keys for new polls.
- Markers cannot be listed by web clients. Hashes are pseudonymous, not encryption.
  Firestore still has write metadata, and observers can infer changes from live totals.
  This is not a cryptographically secret election system.
- Deleting a draft or closed poll atomically retires the ID and removes the parent and
  aggregate. Closing an open poll is a separate confirmed action. If reopened before
  deletion, the rules reject deletion. The web client cannot enumerate or delete private
  participation records. Firestore leaves subcollections in place, including legacy rosters.
  Do not promise permanent erasure of those records. Any retention cleanup requires a
  separate, authorized operation.

## Verification

Use Node 24, Java 21 and npm ci, then npm run test:rules. Tests target only
demo-scyp-rules. For an authorized, isolated preview, configure the existing Firebase
web settings for a test project, enable Google sign-in and authorize the preview hostname.
Use a disposable open poll, confirm a verified school login can vote once, reload and
check that another submission is blocked. Confirm a personal account cannot vote.
Check the two markers contain only used=true. Do not send ID tokens or account data.
