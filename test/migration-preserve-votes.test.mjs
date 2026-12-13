import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const projectId = JSON.parse(fs.readFileSync(".firebaserc", "utf8")).projects.default;
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error("Run this migration integration test through the Firestore Emulator.");
}
if (getApps().length === 0) initializeApp({ projectId });
const db = getFirestore();

test("poll window migration preserves vote totals and voter markers", async () => {
  const pollRef = db.collection("polls").doc("migration-preserves-vote-data");
  const voterRef = pollRef.collection("voters").doc("synthetic-voter");
  const markerTime = Timestamp.fromDate(new Date("2026-12-13T00:00:00.000Z"));
  const original = {
    status: "open",
    options: ["Option A", "Option B"],
    startAt: "2026-12-12T00:00",
    endAt: "2026-12-19T00:00",
    counts: { "0": 3, "Option B": 2 },
    voteCount: 5,
  };

  try {
    await pollRef.set(original);
    await voterRef.set({ createdAt: markerTime });
    const migration = spawnSync(process.execPath, ["functions/scripts/migrate-legacy-poll-windows.mjs", "--apply"], {
      encoding: "utf8",
      env: process.env,
    });
    assert.equal(migration.status, 0, migration.stderr || "Emulator migration failed");

    const [updated, marker, audits] = await Promise.all([
      pollRef.get(),
      voterRef.get(),
      db.collection("auditLogs").where("pollPath", "==", pollRef.path).get(),
    ]);
    assert.equal(updated.get("startAt"), original.startAt);
    assert.equal(updated.get("endAt"), original.endAt);
    assert.equal(updated.get("startAtTs").toMillis(), Date.parse("2026-12-11T17:00:00.000Z"));
    assert.equal(updated.get("endAtTs").toMillis(), Date.parse("2026-12-18T17:00:00.000Z"));
    assert.deepEqual(updated.get("counts"), original.counts);
    assert.equal(updated.get("voteCount"), original.voteCount);
    assert.equal(marker.get("createdAt").toMillis(), markerTime.toMillis());
    assert.equal(audits.size, 1);
  } finally {
    const audits = await db.collection("auditLogs").where("pollPath", "==", pollRef.path).get();
    const cleanup = db.batch();
    cleanup.delete(voterRef);
    cleanup.delete(pollRef);
    audits.docs.forEach((audit) => cleanup.delete(audit.ref));
    await cleanup.commit();
  }
});
