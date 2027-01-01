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

function studentDb(
  uid = "student-1",
  email = "student@yantakao.ac.th",
  email_verified = true,
  sign_in_provider = "google.com",
) {
  return env
    .authenticatedContext(uid, {
      email,
      email_verified,
      firebase: { sign_in_provider },
    })
    .firestore();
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

test("a non-Google sign-in provider cannot read participation markers even with a verified school email", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "student-1"), {
      createdAt: new Date(),
    });
  });
  await assertFails(
    getDoc(doc(studentDb("student-1", "student@yantakao.ac.th", true, "password"), "polls", "poll", "voters", "student-1")),
  );
});

test("a lookalike school domain prefix cannot read participation markers", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "polls", "poll", "voters", "student-1"), {
      createdAt: new Date(),
    });
  });
  await assertFails(
    getDoc(doc(studentDb("student-1", "student@evil-yantakao.ac.th", true, "google.com"), "polls", "poll", "voters", "student-1")),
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

test("only admins may create, list, or delete eligible-voter records", async () => {
  await seedAdmin();
  const email = "student@yantakao.ac.th";
  const rosterDoc = doc(adminDb(), "polls", "poll", "eligibleVoters", email);
  await assertSucceeds(setDoc(rosterDoc, { email, active: true, updatedAt: serverTimestamp() }));
  await assertSucceeds(getDocs(collection(adminDb(), "polls", "poll", "eligibleVoters")));
  await seedInactiveAdmin("student-1");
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


test("anonymous feedback accepts only the public form schema and cannot be read back", async () => {
  const db = env.unauthenticatedContext().firestore();
  const feedback = doc(db, "feedback", "valid-feedback");
  await assertSucceeds(setDoc(feedback, {
    category: "เสนอไอเดีย",
    message: "อยากให้เพิ่มกิจกรรมแนะแนวการศึกษา",
    createdAt: serverTimestamp(),
    isAnonymous: true,
  }));
  await assertFails(getDoc(feedback));
  await assertFails(getDocs(collection(db, "feedback")));
});

test("feedback rejects invalid categories, oversized messages, and unexpected personal fields", async () => {
  const db = env.unauthenticatedContext().firestore();
  const base = {
    category: "เสนอไอเดีย",
    message: "อยากให้เพิ่มกิจกรรมแนะแนวการศึกษา",
    createdAt: serverTimestamp(),
    isAnonymous: true,
  };
  await assertFails(setDoc(doc(db, "feedback", "bad-category"), { ...base, category: "อื่น ๆ" }));
  await assertFails(setDoc(doc(db, "feedback", "long-message"), { ...base, message: "x".repeat(3001) }));
  await assertFails(setDoc(doc(db, "feedback", "unexpected-field"), { ...base, studentId: "private-id" }));
  await assertFails(setDoc(doc(db, "feedback", "bad-contact"), { ...base, contact: "x".repeat(201) }));
});

test("only active administrators can read feedback submissions", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "feedback", "private-feedback"), {
      category: "แจ้งปัญหา",
      message: "ข้อมูลทดสอบ",
      createdAt: new Date(),
      isAnonymous: true,
    });
  });
  await assertFails(getDoc(doc(studentDb(), "feedback", "private-feedback")));
  await seedAdmin();
  await assertSucceeds(getDoc(doc(adminDb(), "feedback", "private-feedback")));
});

test("organizationMembers handles missing visible field safely", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "organizationMembers", "visible-member"), {
      position: "ประธานสภานักเรียน",
      visible: true,
    });
    await setDoc(doc(db, "organizationMembers", "hidden-member"), {
      position: "งานวิชาการ",
      visible: false,
    });
    await setDoc(doc(db, "organizationMembers", "missing-visible"), {
      position: "งานประชาสัมพันธ์",
    });
  });
  const guest = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(guest, "organizationMembers", "visible-member")));
  await assertFails(getDoc(doc(guest, "organizationMembers", "hidden-member")));
  await assertFails(getDoc(doc(guest, "organizationMembers", "missing-visible")));
  await seedAdmin();
  const admin = adminDb();
  await assertSucceeds(getDoc(doc(admin, "organizationMembers", "hidden-member")));
  await assertSucceeds(getDoc(doc(admin, "organizationMembers", "missing-visible")));
});
