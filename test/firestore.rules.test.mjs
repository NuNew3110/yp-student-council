import fs from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  deleteDoc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  Timestamp,
  updateDoc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

const projectId = "demo-voting-rules";
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { rules: fs.readFileSync("firestore.rules", "utf8") },
  });
});

after(async () => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll"), {
      status: "open",
      visible: true,
      options: ["Option A", "Option B"],
      counts: { "Option A": 4, "Option B": 2, "1": 2 },
      voteCount: 8,
    });
  });
});

function student(email = "student@yantakao.ac.th", email_verified = true) {
  return env.authenticatedContext("student-1", { email, email_verified }).firestore();
}

async function castVote(db, option = "0", total = 9) {
  const batch = writeBatch(db);
  batch.set(doc(db, "polls", "poll", "voters", "student-1"), {
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, "polls", "poll"), {
    [`counts.${option}`]: 1,
    voteCount: total,
    updatedAt: serverTimestamp(),
  });
  return batch.commit();
}

test("school email verified vote preserves legacy option-key counts", async () => {
  await assertSucceeds(castVote(student()));
  let snapshot;
  await env.withSecurityRulesDisabled(async (context) => {
    snapshot = await getDoc(doc(context.firestore(), "polls", "poll"));
  });
  assert.deepEqual(snapshot.data().counts, {
    "Option A": 4,
    "Option B": 2,
    "1": 2,
    "0": 1,
  });
  assert.equal(snapshot.data().voteCount, 9);
  const visibleOptionA = (Number(snapshot.data().counts["0"]) || 0)
    + (Number(snapshot.data().counts["Option A"]) || 0);
  const visibleOptionB = (Number(snapshot.data().counts["1"]) || 0)
    + (Number(snapshot.data().counts["Option B"]) || 0);
  assert.deepEqual([visibleOptionA, visibleOptionB], [5, 4]);
});

test("unverified or non-school accounts cannot vote", async () => {
  await assertFails(castVote(student("student@yantakao.ac.th", false)));
  await assertFails(castVote(student("student@example.com", true)));
});

test("voter marker prevents a second vote", async () => {
  await assertSucceeds(castVote(student()));
  await assertFails(castVote(student()));
});

test("vote must increment exactly one valid option and total", async () => {
  const db = student();
  await assertFails(updateDoc(doc(db, "polls", "poll"), {
    "counts.0": 99,
    voteCount: 9,
    updatedAt: serverTimestamp(),
  }));
  await assertFails(castVote(db, "2"));
  await assertFails(updateDoc(doc(db, "polls", "poll"), { title: "tampered" }));
});

test("voters cannot update or delete another student's voter marker", async () => {
  const marker = doc(student(), "polls", "poll", "voters", "someone-else");
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "someone-else"), {
      createdAt: Timestamp.fromMillis(1),
    });
  });

  await assertFails(updateDoc(marker, { createdAt: serverTimestamp() }));
  await assertFails(deleteDoc(marker));
});

test("a vote cannot increment more than one option", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      counts: { "0": 0, "1": 0 },
      voteCount: 0,
    });
  });

  const db = student();
  const batch = writeBatch(db);
  batch.set(doc(db, "polls", "poll", "voters", "student-1"), {
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, "polls", "poll"), {
    "counts.0": 1,
    "counts.1": 1,
    voteCount: 2,
    updatedAt: serverTimestamp(),
  });
  await assertFails(batch.commit());
});

test("eight-option vote evaluates without Rules expression-limit errors", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      options: ["A", "B", "C", "D", "E", "F", "G", "H"],
      counts: {},
      voteCount: 0,
    });
  });
  await assertSucceeds(castVote(student(), "7", 1));
});

test("voters cannot inspect another marker or list markers", async () => {
  const db = student();
  await assertFails(getDoc(doc(db, "polls", "poll", "voters", "someone-else")));
  await assertFails(getDocs(collection(db, "polls", "poll", "voters")));
  const anonymousDb = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anonymousDb, "polls", "poll", "voters", "student-1")));
});

test("poll opening and closing timestamps are enforced at the database", async () => {
  const db = student();
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      startAtTs: Timestamp.fromMillis(Date.now() + 60_000),
      endAtTs: Timestamp.fromMillis(Date.now() + 120_000),
    });
  });
  await assertFails(castVote(db));
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      startAtTs: Timestamp.fromMillis(Date.now() - 120_000),
      endAtTs: Timestamp.fromMillis(Date.now() - 60_000),
    });
  });
  await assertFails(castVote(student("student-2@yantakao.ac.th")));
});

test("legacy date strings are safely enabled after timestamp migration", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      startAt: "2020-01-01T00:00",
      endAt: "2099-01-01T00:00",
    });
  });
  await assertFails(castVote(student()));
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      startAtTs: Timestamp.fromMillis(Date.now() - 120_000),
      endAtTs: Timestamp.fromMillis(Date.now() + 120_000),
    });
  });
  await assertSucceeds(castVote(student()));
});
