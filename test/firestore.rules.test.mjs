import fs from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

const projectId = "demo-scyp-rules";
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { rules: fs.readFileSync("firestore.rules", "utf8") },
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll"), {
      status: "open",
      visible: true,
      options: ["ตัวเลือก ก", "ตัวเลือก ข"],
      counts: { "0": 0, "1": 0 },
      voteCount: 0,
    });
  });
});

function studentDb(uid = "student-1", email = "student@yantakao.ac.th", email_verified = true) {
  return env.authenticatedContext(uid, { email, email_verified }).firestore();
}

function castVote(db, uid = "student-1", count = 1) {
  const batch = writeBatch(db);
  batch.set(doc(db, "polls", "poll", "voters", uid), {
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, "polls", "poll"), {
    "counts.0": count,
    voteCount: count,
    updatedAt: serverTimestamp(),
  });
  return batch.commit();
}

test("verified school account can cast a valid atomic vote", async () => {
  await assertSucceeds(castVote(studentDb()));
});

test("school domain with an extra suffix is denied", async () => {
  await assertFails(
    castVote(studentDb("student-1", "student@yantakao.ac.th.attacker.example")),
  );
});

test("unverified school account is denied", async () => {
  await assertFails(
    castVote(studentDb("student-1", "student@yantakao.ac.th", false)),
  );
});

test("a voter marker prevents the same account from voting twice", async () => {
  const db = studentDb();
  await assertSucceeds(castVote(db));
  await assertFails(castVote(db));
});

test("a student cannot change the tally without a matching voter marker", async () => {
  const db = studentDb();
  await assertFails(
    updateDoc(doc(db, "polls", "poll"), {
      "counts.0": 1,
      voteCount: 1,
      updatedAt: serverTimestamp(),
    }),
  );
});

test("a non-school account cannot create polls", async () => {
  const db = env.authenticatedContext("outsider", {
    email: "person@example.com",
    email_verified: true,
  }).firestore();
  await assertFails(
    setDoc(doc(db, "polls", "new-poll"), {
      status: "open",
      visible: true,
      options: ["ตัวเลือก ก", "ตัวเลือก ข"],
      counts: { "0": 0, "1": 0 },
      voteCount: 0,
    }),
  );
});
