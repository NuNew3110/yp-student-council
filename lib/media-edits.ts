import { collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, type DocumentData, type DocumentReference } from "firebase/firestore";
import { auth, db } from "./firebase";

const enabled = process.env.NEXT_PUBLIC_SCYP_MEDIA_CLEANUP === "true";
let running = false;

// The queue survives closing a tab. A failed cleanup never rolls back an editor's save.
export async function retryMediaCleanup() {
  if (running || !enabled || !db || !auth?.currentUser) return;
  running = true;
  try {
    const jobs = await getDocs(query(collection(db, "mediaCleanupJobs"), orderBy("queuedAt"), limit(3)));
    for (const job of jobs.docs) {
      const response = await fetch("/api/drive/cleanup", {
        method: "POST",
        headers: { Authorization: "Bearer " + await auth.currentUser.getIdToken(), "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id }),
      });
      if (!response.ok) break;
    }
  } catch {
    console.warn("Media cleanup deferred");
  } finally {
    running = false;
  }
}

// Read the previous image in the same transaction as its replacement, not from stale UI state.
export async function editMedia(ref: DocumentReference, patch: DocumentData | null, merge = false) {
  await runTransaction(ref.firestore, async transaction => {
    const previous = (await transaction.get(ref)).data();
    if (!patch) transaction.delete(ref);
    else if (merge) transaction.set(ref, patch, { merge: true });
    else transaction.update(ref, patch);
    if (!enabled || !previous) return;
    const images = (row: DocumentData) => [row.coverImage, row.imageUrl, row.branding?.logoUrl];
    const next = images({ ...previous, ...patch });
    for (const source of new Set(images(previous))) {
      const match = typeof source === "string" && source.match(/^\/api\/media\/([A-Za-z0-9_-]{10,150})$/);
      if (!match || (patch && next.includes(source))) continue;
      transaction.set(doc(collection(ref.firestore, "mediaCleanupJobs")), {
        fileId: match[1], queuedAt: serverTimestamp(),
      });
    }
  });
  void retryMediaCleanup();
}
