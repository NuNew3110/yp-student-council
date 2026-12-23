import fs from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  collection,
} from "firebase/firestore";

const projectId = "demo-scyp-rules";
const manyOptions = Array.from({ length: 12 }, (_, index) => `ตัวเลือก ${index + 1}`);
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
    const counts = Object.fromEntries(manyOptions.map((_, index) => [String(index), 0]));
    await setDoc(doc(context.firestore(), "polls", "poll"), {
      status: "open",
      visible: true,
      options: manyOptions,
      counts,
      voteCount: 0,
    });
  });
});

function studentDb(uid = "student-1", email = "student@yantakao.ac.th", email_verified = true) {
  return env.authenticatedContext(uid, { email, email_verified }).firestore();
}

function adminDb(uid = "admin-1") {
  return env.authenticatedContext(uid).firestore();
}

async function seedAdmin(uid = "admin-1") {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "adminMembers", uid), {
      active: true,
      role: "admin",
    });
  });
}

async function seedInactiveAdmin(uid) {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "adminMembers", uid), {
      active: false,
      role: "admin",
    });
  });
}

test("a verified school client cannot directly write a vote marker or tally", async () => {
  const db = studentDb();
  const batch = writeBatch(db);
  batch.set(doc(db, "polls", "poll", "voters", "student-1"), {
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, "polls", "poll"), {
    "counts.11": 1,
    voteCount: 1,
    updatedAt: serverTimestamp(),
  });
  await assertFails(batch.commit());
});

test("a school email with an extra suffix cannot read its participation marker", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "student-1"), {
      createdAt: new Date(),
    });
  });
  await assertFails(
    getDoc(doc(studentDb("student-1", "student@yantakao.ac.th.attacker.example"), "polls", "poll", "voters", "student-1")),
  );
});

test("an unverified school account cannot read participation markers", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "student-1"), {
      createdAt: new Date(),
    });
  });
  await assertFails(
    getDoc(doc(studentDb("student-1", "student@yantakao.ac.th", false), "polls", "poll", "voters", "student-1")),
  );
});

test("a student can read only their own immutable participation marker", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "student-1"), {
      createdAt: new Date(),
    });
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "student-2"), {
      createdAt: new Date(),
    });
  });
  const db = studentDb();
  await assertSucceeds(getDoc(doc(db, "polls", "poll", "voters", "student-1")));
  await assertFails(getDoc(doc(db, "polls", "poll", "voters", "student-2")));
  await assertFails(setDoc(doc(db, "polls", "poll", "voters", "student-1"), { createdAt: serverTimestamp() }));
  await assertFails(deleteDoc(doc(db, "polls", "poll", "voters", "student-1")));
  await assertFails(getDocs(collection(db, "polls", "poll", "voters")));
});

test("an admin client cannot change counts or voteCount", async () => {
  await seedAdmin();
  await assertFails(
    updateDoc(doc(adminDb(), "polls", "poll"), {
      "counts.0": 42,
      voteCount: 42,
    }),
  );
});

test("an admin can update poll status metadata without changing the tally", async () => {
  await seedAdmin();
  await assertSucceeds(
    updateDoc(doc(adminDb(), "polls", "poll"), {
      status: "closed",
      visible: false,
      updatedAt: serverTimestamp(),
    }),
  );
});

test("poll documents cannot be deleted directly from clients, including by admins", async () => {
  await seedAdmin();
  await assertFails(deleteDoc(doc(adminDb(), "polls", "poll")));

  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "inactive-admin-poll"), {
      status: "draft",
      options: manyOptions,
      counts: {},
      voteCount: 0,
    });
  });
  await seedInactiveAdmin("inactive-admin");
  await assertFails(deleteDoc(doc(adminDb("inactive-admin"), "polls", "inactive-admin-poll")));
});

test("an admin cannot reopen or edit a poll once server-side deletion has started", async () => {
  await seedAdmin();
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), {
      status: "deleting",
      visible: false,
    });
  });
  await assertFails(updateDoc(doc(adminDb(), "polls", "poll"), {
    status: "open",
    visible: true,
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(adminDb(), "polls", "poll"), {
    title: "Changed during deletion",
  }));
});

test("admin poll creation requires at least three options, an empty tally, and has no eight-option ceiling", async () => {
  await seedAdmin();
  const db = adminDb();
  await assertFails(
    setDoc(doc(db, "polls", "two-options"), {
      status: "draft",
      options: ["ตัวเลือก ก", "ตัวเลือก ข"],
      counts: {},
      voteCount: 0,
    }),
  );
  await assertFails(
    setDoc(doc(db, "polls", "preloaded-tally"), {
      status: "draft",
      options: manyOptions,
      counts: { "0": 4 },
      voteCount: 4,
    }),
  );
  await assertSucceeds(
    setDoc(doc(db, "polls", "valid-poll"), {
      status: "draft",
      options: manyOptions,
      counts: {},
      voteCount: 0,
    }),
  );
});

test("eligible-voter subcollections are not client-managed; school-domain verification is automatic", async () => {
  await seedAdmin();
  const email = "student@yantakao.ac.th";
  const rosterDoc = doc(adminDb(), "polls", "poll", "eligibleVoters", email);
  await assertFails(setDoc(rosterDoc, { email, active: true, updatedAt: serverTimestamp() }));
  await assertFails(getDocs(collection(adminDb(), "polls", "poll", "eligibleVoters")));
  const student = studentDb();
  await assertFails(getDoc(doc(student, "polls", "poll", "eligibleVoters", email)));
  await assertFails(setDoc(doc(student, "polls", "poll", "eligibleVoters", email), { email, active: true }));
  await assertFails(deleteDoc(doc(student, "polls", "poll", "eligibleVoters", email)));
});

test("a non-school account cannot create polls", async () => {
  await seedInactiveAdmin("outsider");
  const db = env.authenticatedContext("outsider", {
    email: "person@example.com",
    email_verified: true,
  }).firestore();
  await assertFails(
    setDoc(doc(db, "polls", "new-poll"), {
      status: "open",
      visible: true,
      options: manyOptions,
      counts: {},
      voteCount: 0,
    }),
  );
});
