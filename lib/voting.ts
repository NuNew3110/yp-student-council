import { doc, getDoc, increment, writeBatch, type Firestore } from "firebase/firestore";

export async function schoolKey(pollId: string, email: string) {
  const bytes = new TextEncoder().encode(pollId + ":" + email.toLowerCase());
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function hasVotedInPoll(db: Firestore, user: { uid: string; email: string | null }, pollId: string) {
  const poll = doc(db, "polls", pollId);
  if ((await getDoc(doc(poll, "voters", user.uid))).exists()) return true;
  if (!user.email) return false;
  return (await getDoc(doc(poll, "schoolKeys", await schoolKey(pollId, user.email)))).exists();
}

// Every marker is fixed and choice-free. Rules require all three writes together.
export async function castVote(db: Firestore, user: { uid: string; email: string | null },
  pollId: string, options: string[], index: number) {
  if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") throw new Error("พรีวิวแบบอ่านอย่างเดียว");
  if (!user.email || !Number.isInteger(index) || index < 0 || index >= options.length) {
    throw new Error("กรุณาตรวจสอบบัญชีและตัวเลือก");
  }
  const poll = doc(db, "polls", pollId);
  const key = await schoolKey(pollId, user.email);
  const batch = writeBatch(db);
  batch.set(doc(poll, "voters", user.uid), { used: true });
  batch.set(doc(poll, "schoolKeys", key), { used: true });
  // Including the unchanged options prevents stale screens from voting for a reordered option.
  batch.update(poll, { options, [`counts.${index}`]: increment(1), voteCount: increment(1) });
  await batch.commit();
}

export async function deleteClosedPoll(db: Firestore, pollId: string) {
  if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") throw new Error("พรีวิวแบบอ่านอย่างเดียว");
  const batch = writeBatch(db);
  batch.delete(doc(db, "polls", pollId));
  batch.set(doc(db, "retiredPolls", pollId), { retired: true });
  await batch.commit();
}
