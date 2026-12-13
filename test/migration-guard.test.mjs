import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";

const projectId = JSON.parse(readFileSync(".firebaserc", "utf8")).projects.default;

test("production apply stops before credentials or Firestore without explicit project confirmation", () => {
  const env = { ...process.env };
  delete env.FIRESTORE_EMULATOR_HOST;
  const result = spawnSync(process.execPath, ["functions/scripts/migrate-legacy-poll-windows.mjs", "--apply"], {
    encoding: "utf8",
    env,
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, new RegExp(`--confirm-project=${projectId}`));
  assert.doesNotMatch(result.stderr, /default credentials|Could not load/);
});
