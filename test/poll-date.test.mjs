import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLegacyPollDate } from "../functions/scripts/poll-date.mjs";

test("datetime-local values are interpreted as Thailand UTC+7", () => {
  assert.equal(
    parseLegacyPollDate("2025-06-01T08:30").toDate().toISOString(),
    "2025-06-01T01:30:00.000Z",
  );
  assert.equal(
    parseLegacyPollDate("2025-06-01T08:30:15").toDate().toISOString(),
    "2025-06-01T01:30:15.000Z",
  );
  assert.equal(
    parseLegacyPollDate("2025-06-01").toDate().toISOString(),
    "2025-05-31T17:00:00.000Z",
  );
});

test("explicit timezone offsets are retained", () => {
  assert.equal(
    parseLegacyPollDate("2025-06-01T08:30:00Z").toDate().toISOString(),
    "2025-06-01T08:30:00.000Z",
  );
  assert.equal(
    parseLegacyPollDate("2025-06-01T08:30:00+07:00").toDate().toISOString(),
    "2025-06-01T01:30:00.000Z",
  );
});

test("invalid or ambiguous dates are rejected for manual review", () => {
  assert.equal(parseLegacyPollDate("2025-02-30T08:30"), undefined);
  assert.equal(parseLegacyPollDate("2025-06-01T25:30"), undefined);
  assert.equal(parseLegacyPollDate("June 1, 2025 08:30"), undefined);
  assert.equal(parseLegacyPollDate("2025-06-01T08:30+15:00"), undefined);
});

test("empty and whitespace-only values are recognized as unset by the parser", () => {
  assert.equal(parseLegacyPollDate(""), null);
  assert.equal(parseLegacyPollDate("   "), null);
});
