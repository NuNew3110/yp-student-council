import { initializeApp, applicationDefault, getApps } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { readFile } from "node:fs/promises";
import { parseLegacyPollDate } from "./poll-date.mjs";

const projectConfig = JSON.parse(await readFile(new URL("../../.firebaserc", import.meta.url), "utf8"));
const projectId = projectConfig.projects.default;
const apply = process.argv.includes("--apply");
const confirmedProject = process.argv.find((argument) => argument.startsWith("--confirm-project="))?.slice("--confirm-project=".length);
const emulatorMode = !!process.env.FIRESTORE_EMULATOR_HOST;

if (apply && !emulatorMode && confirmedProject !== projectId) {
  throw new Error(`No writes performed: production apply requires --confirm-project=${projectId}.`);
}

if (getApps().length === 0) {
  initializeApp({
    projectId,
    ...(process.env.FIRESTORE_EMULATOR_HOST ? {} : { credential: applicationDefault() }),
  });
}

const db = getFirestore();

const polls = await db.collection("polls").get();
const candidates = [];
const risks = [];

for (const snapshot of polls.docs) {
  const data = snapshot.data();
  const patch = {};
  const original = {};
  const resolved = {};
  let hasPartialTimestampPair = false;
  for (const key of ["startAt", "endAt"]) {
    const timestampKey = `${key}Ts`;
    const raw = data[key];
    if (typeof raw === "string" && raw.trim() === "") {
      risks.push({ pollId: snapshot.id, field: key, value: raw, reason: "legacy date string is empty or whitespace; requires manual review" });
      if (!(timestampKey in data)) continue;
    }
    if (timestampKey in data) {
      if (!(data[timestampKey] instanceof Timestamp)) {
        risks.push({ pollId: snapshot.id, field: timestampKey, reason: "timestamp field is not a Firestore Timestamp" });
      } else {
        resolved[key] = data[timestampKey];
        if (typeof raw === "string" && raw.trim()) {
          const legacyEquivalent = parseLegacyPollDate(raw);
          if (legacyEquivalent === undefined || (legacyEquivalent && legacyEquivalent.toMillis() !== data[timestampKey].toMillis())) {
            risks.push({ pollId: snapshot.id, field: key, reason: "legacy string disagrees with existing timestamp" });
          }
        }
      }
      continue;
    }
    if (raw === undefined || raw === null) continue;
    if (typeof raw !== "string") {
      risks.push({ pollId: snapshot.id, field: key, reason: "legacy value is not a string" });
      continue;
    }
    const timestamp = parseLegacyPollDate(raw);
    if (timestamp === undefined || timestamp === null) {
      risks.push({ pollId: snapshot.id, field: key, value: raw, reason: "invalid or ambiguous date; requires manual review" });
      continue;
    }
    patch[timestampKey] = timestamp;
    original[key] = data[key];
    resolved[key] = timestamp;
  }
  hasPartialTimestampPair = ("startAtTs" in data) !== ("endAtTs" in data);
  if (hasPartialTimestampPair) risks.push({ pollId: snapshot.id, reason: "only one timestamp field currently exists" });
  if (resolved.startAt && resolved.endAt && resolved.endAt.toMillis() <= resolved.startAt.toMillis()) {
    risks.push({ pollId: snapshot.id, reason: "endAt is not later than startAt" });
  }
  if (Object.keys(patch).length) candidates.push({ ref: snapshot.ref, id: snapshot.id, patch, original });
}

console.log(JSON.stringify({ projectId, mode: apply ? "apply" : "dry-run", scannedPollCount: polls.size, migrationCandidateCount: candidates.length, riskyPollCount: new Set(risks.map((item) => item.pollId)).size, candidates: candidates.map(({ id, patch, original }) => ({
  pollId: id,
  original,
  timestamps: Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, value.toDate().toISOString()])),
})), risks }, null, 2));

if (!apply) {
  console.log("Dry-run only. Re-run with --apply to write additive timestamp fields and audit entries.");
  process.exitCode = risks.length ? 2 : 0;
} else {
  if (risks.length) throw new Error("No writes performed: resolve all reported risks and run dry-run again.");
  for (const item of candidates) {
    const auditRef = db.collection("auditLogs").doc();
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(item.ref);
      if (!current.exists) throw new Error(`Poll ${item.id} disappeared; no write performed for it.`);
      const data = current.data();
      for (const [key, oldValue] of Object.entries(item.original)) {
        if (data[key] !== oldValue || `${key}Ts` in data) {
          throw new Error(`Poll ${item.id} changed after preview; re-run dry-run.`);
        }
      }
      transaction.update(item.ref, { ...item.patch, updatedAt: FieldValue.serverTimestamp() });
      transaction.create(auditRef, {
        action: "legacy_poll_window_timestamp_migration",
        pollPath: item.ref.path,
        oldValues: item.original,
        newValues: item.patch,
        createdAt: FieldValue.serverTimestamp(),
        migrationTool: "migrate-legacy-poll-windows",
      });
    });
  }
  console.log(`Migrated ${candidates.length} poll(s); source strings were preserved.`);
}
