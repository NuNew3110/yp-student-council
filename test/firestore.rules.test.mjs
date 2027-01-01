import assert from "node:assert/strict";
import { castVote, deleteClosedPoll, schoolKey } from "../lib/voting.ts";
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

test("a partial batch with a timestamp and no email guard is denied", async () => {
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

test("direct deletion and reopening a cleanup lock are denied even for administrators", async () => {
  await seedAdmin();
  const poll = doc(adminDb(), "polls", "poll");
  await assertFails(deleteDoc(poll));
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), { status: "deleting" });
  });
  await assertFails(updateDoc(poll, { status: "open" }));
});

test("client batch increments one aggregate without storing a choice", async () => {
  const db = studentDb();
  const user = { uid: "student-1", email: "student@yantakao.ac.th" };
  await assertSucceeds(castVote(db,user,"poll",manyOptions,11));
  await assertFails(castVote(db,user,"poll",manyOptions,1));
});

const student = { uid: "student-1", email: "student@yantakao.ac.th" };

async function patchPoll(fields) {
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), "polls", "poll"), fields);
  });
}

test("simultaneous votes count once and a new UID cannot reuse the same email", async () => {
  const db = studentDb();
  const results = await Promise.allSettled([0, 1].map(i => castVote(db, student, "poll", manyOptions, i)));
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  const data = (await getDoc(doc(db, "polls", "poll"))).data();
  assert.equal(data.voteCount, 1);
  assert.equal(data.counts["0"] + data.counts["1"], 1);
  const other = { uid: "another", email: student.email.toUpperCase() };
  await assertFails(castVote(studentDb(other.uid, other.email), other, "poll", manyOptions, 3));
  assert.deepEqual((await getDoc(doc(db, "polls", "poll", "voters", student.uid))).data(), { used: true });
  const key = await schoolKey("poll", student.email);
  assert.deepEqual((await getDoc(doc(db, "polls", "poll", "schoolKeys", key))).data(), { used: true });
  await assertFails(getDocs(collection(db, "polls", "poll", "schoolKeys")));
  await assertFails(getDoc(doc(studentDb("other", "other@yantakao.ac.th"), "polls", "poll", "schoolKeys", key)));
});

test("denies anonymous, unverified, wrong domain and non-Google votes", async () => {
  for (const client of [env.unauthenticatedContext().firestore(), studentDb(student.uid, student.email, false),
    studentDb(student.uid, "student@yantakao.ac.th.bad"), studentDb(student.uid, student.email, true, "password")]) {
    await assertFails(castVote(client, student, "poll", manyOptions, 2));
  }
});

test("time, visibility, stale options and closed status are checked at commit", async () => {
  const db = studentDb();
  const submit = () => castVote(db, student, "poll", manyOptions, 2);
  for (const fields of [{visible:false}, {visible:true,status:"closed"}, {status:"open",startAt:"missing timestamp"},
    {startAtTs:new Date(Date.now()+600000)}, {startAtTs:new Date(0),endAtTs:new Date(0)}]) {
    await patchPoll(fields);
    await assertFails(submit());
  }
  await patchPoll({endAtTs:new Date(Date.now()+600000)});
  await assertFails(castVote(db, student, "poll", [...manyOptions].reverse(), 2));
  await assertSucceeds(submit());
});

test("forged aggregate, split writes, extra fields and option-bearing markers fail", async () => {
  const db = studentDb();
  const poll = doc(db, "polls", "poll");
  const key = await schoolKey("poll", student.email);
  const good = { "counts.0":1, voteCount:1 };
  for (const [patch, marker, guard] of [
    [good, null, true], [good, {used:true}, false], [good, {used:true, choice:0}, true],
    [{...good,"counts.1":1}], [{...good,title:"edited"}], [{...good,voteCount:2}],
    [{"counts.0":-1,voteCount:1}], [{"counts.00":1,voteCount:1}], [{"counts.12":1,voteCount:1}],
    [{"counts.0":2,voteCount:1}], [{voteCount:1}], [null],
  ]) {
    const batch = writeBatch(db);
    if (marker !== null) batch.set(doc(poll,"voters",student.uid),marker || {used:true});
    if (guard !== false) batch.set(doc(poll,"schoolKeys",key),{used:true});
    if (patch) batch.update(poll,patch);
    await assertFails(batch.commit());
  }
  assert.equal((await getDoc(poll)).data().voteCount, 0);
});

test("sparse and large polls support concurrent students and more than 64 options", async () => {
  const options = Array.from({length:101},(_,i)=>"option " + i);
  await patchPoll({ options, counts:{} });
  await assertSucceeds(castVote(studentDb(),student,"poll",options,100));
  const other = {uid:"other",email:"other@yantakao.ac.th"};
  await assertSucceeds(castVote(studentDb(other.uid,other.email),other,"poll",options,65));
  const result = (await getDoc(doc(studentDb(),"polls","poll"))).data();
  assert.deepEqual(result.counts, {"65":1,"100":1});
});

test("only an admin may retire a closed poll, its ID cannot be recreated", async () => {
  await seedAdmin();
  const admin = adminDb();
  await assertFails(deleteClosedPoll(admin,"poll"));
  await patchPoll({status:"closed"});
  await assertFails(deleteClosedPoll(studentDb(),"poll"));
  await assertSucceeds(deleteClosedPoll(admin,"poll"));
  await assertFails(setDoc(doc(admin,"polls","poll"),{options:manyOptions,status:"open",counts:{},voteCount:0}));
});

test("different students voting concurrently preserve both increments", async () => {
  const second = {uid:"student-2", email:"next@yantakao.ac.th"};
  const db = studentDb();
  await Promise.all([castVote(db,student,"poll",manyOptions,3),
    castVote(studentDb(second.uid,second.email),second,"poll",manyOptions,3)]);
  const data = (await getDoc(doc(db,"polls","poll"))).data();
  assert.equal(data.voteCount,2);
  assert.equal(data.counts["3"],2);
});

test("a legacy voter marker prevents a new vote and other polls remain independent", async () => {
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db,"polls","poll","voters",student.uid),{createdAt:new Date()});
    await setDoc(doc(db,"polls","another"),{options:manyOptions,status:"open",visible:true,counts:{},voteCount:0});
  });
  const db = studentDb();
  await assertFails(castVote(db,student,"poll",manyOptions,0));
  await assertSucceeds(castVote(db,student,"another",manyOptions,0));
});

test("cleanup lease blocks racing image writes and expires safely", async () => {
  await seedAdmin();
  const admin = adminDb();
  const lock = doc(admin,"mediaMaintenance","lease");
  const lease = {owner:"admin-1",startedAt:serverTimestamp()};
  const job = {fileId:"managedFile001",queuedAt:serverTimestamp()};
  await assertFails(setDoc(doc(studentDb(),"mediaCleanupJobs","fake"),job));
  await assertFails(setDoc(doc(studentDb(),"mediaMaintenance","lease"),lease));
  await assertSucceeds(setDoc(doc(admin,"mediaCleanupJobs","job"),job));
  await assertSucceeds(setDoc(lock,lease));
  await assertFails(setDoc(lock,lease));
  const image = doc(admin,"news","demo");
  await assertFails(setDoc(image,{coverImage:"/api/media/managedFile001"}));
  await assertSucceeds(deleteDoc(lock));
  await assertSucceeds(setDoc(image,{coverImage:"/api/media/managedFile001"}));
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(),"mediaMaintenance","lease"),{owner:"admin-1",startedAt:new Date(0)});
  });
  await assertSucceeds(deleteDoc(image));
});
