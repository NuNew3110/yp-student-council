import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp, getApps } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const projectId = JSON.parse(fs.readFileSync(".firebaserc", "utf8")).projects.default;
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("Run this integration test through the Firestore Emulator.");
}
if (getApps().length === 0) initializeApp({ projectId });
const db = getFirestore();
const ids = [
  "dry-run-valid-local-time",
  "dry-run-invalid-calendar-date",
  "dry-run-reversed-window",
  "dry-run-partial-window",
  "dry-run-invalid-timestamp-type",
  "dry-run-empty-start-at",
  "dry-run-whitespace-end-at",
];

before(async () => {
  const examples = [
    { id: ids[0], startAt: "2025-06-01T08:30", endAt: "2025-06-01T09:30" },
    { id: ids[1], startAt: "2025-02-30T08:30" },
    { id: ids[2], startAt: "2025-06-01T12:00", endAt: "2025-06-01T11:00" },
    { id: ids[3], startAtTs: Timestamp.fromDate(new Date("2025-06-01T01:00:00Z")), endAt: "2025-06-01T10:00" },
    { id: ids[4], startAtTs: "not-a-timestamp", startAt: "2025-06-01T08:30" },
    { id: ids[5], startAt: "" },
    { id: ids[6], endAt: "   " },
  ];
  const batch = db.batch();
  for (const example of examples) {
    const { id, ...data } = example;
    batch.set(db.collection("polls").doc(id), { status: "open", options: ["A", "B"], counts: {}, voteCount: 0, ...data });
  }
  await batch.commit();
});

after(async () => {
  const batch = db.batch();
  for (const id of ids) batch.delete(db.collection("polls").doc(id));
  await batch.commit();
});

test("migration dry-run reports candidates and risks without writing", async () => {
  const child = spawnSync(process.execPath, ["functions/scripts/migrate-legacy-poll-windows.mjs"], {
    encoding: "utf8",
    env: process.env,
  });
  assert.equal(child.status, 2, child.stderr || child.stdout);
  assert.doesNotMatch(child.stderr, /TypeError/);
  assert.match(child.stdout, /"mode": "dry-run"/);
  const report = JSON.parse(child.stdout.slice(child.stdout.indexOf("{"), child.stdout.indexOf("\n}\nDry-run only")) + "\n}");
  console.log("Emulator-only migration dry-run fixture report:", JSON.stringify(report, null, 2));
  assert.ok(report.scannedPollCount >= ids.length);
  assert.equal(report.migrationCandidateCount, 3);
  assert.ok(report.riskyPollCount >= 6);
  assert.ok(report.candidates.some((item) => item.pollId === ids[0]
    && item.timestamps.startAtTs === "2025-06-01T01:30:00.000Z"));
  assert.ok(report.risks.some((item) => item.pollId === ids[1] && item.reason.includes("invalid or ambiguous")));
  assert.ok(report.risks.some((item) => item.pollId === ids[2] && item.reason.includes("endAt")));
  assert.ok(report.risks.some((item) => item.pollId === ids[3] && item.reason.includes("only one timestamp")));
  assert.ok(report.risks.some((item) => item.pollId === ids[4] && item.reason.includes("not a Firestore Timestamp")));
  assert.ok(report.risks.some((item) => item.pollId === ids[5] && item.field === "startAt"
    && item.value === "" && item.reason.includes("empty or whitespace")));
  assert.ok(report.risks.some((item) => item.pollId === ids[6] && item.field === "endAt"
    && item.value === "   " && item.reason.includes("empty or whitespace")));

  const valid = await db.collection("polls").doc(ids[0]).get();
  assert.equal(valid.get("startAtTs"), undefined);
  assert.equal(valid.get("startAt"), "2025-06-01T08:30");
  const audits = await db.collection("auditLogs")
    .where("pollPath", "==", `polls/${ids[0]}`)
    .get();
  assert.equal(audits.size, 0);

  for (const [id, field, expected] of [[ids[5], "startAt", ""], [ids[6], "endAt", "   "]]) {
    const snapshot = await db.collection("polls").doc(id).get();
    assert.equal(snapshot.get(field), expected);
    assert.equal(snapshot.get(`${field}Ts`), undefined);
    const migrationAudits = await db.collection("auditLogs")
      .where("pollPath", "==", `polls/${id}`)
      .get();
    assert.equal(migrationAudits.size, 0);
  }
});
