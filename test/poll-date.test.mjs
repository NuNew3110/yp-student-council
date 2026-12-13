import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLegacyPollDate } from "../functions/scripts/poll-date.mjs";
import { parsePollDate } from "../lib/poll-date.mjs";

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

test("the browser and Migration share date and timezone interpretation", () => {
  const cases = [
    ["2025-06-01", "2025-05-31T17:00:00.000Z"],
    ["2025-06-01T08:30", "2025-06-01T01:30:00.000Z"],
    ["2025-06-01T08:30:15", "2025-06-01T01:30:15.000Z"],
    ["2025-06-01T08:30:00Z", "2025-06-01T08:30:00.000Z"],
    ["2025-06-01T08:30:00+07:00", "2025-06-01T01:30:00.000Z"],
    ["2025-06-01T08:30:00+0700", "2025-06-01T01:30:00.000Z"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(parsePollDate(input).toISOString(), expected);
    assert.equal(parseLegacyPollDate(input).toDate().toISOString(), expected);
  }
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
  assert.equal(parsePollDate("2025-06-01T08:30+14:01"), undefined);
  assert.equal(parsePollDate("2025-02-30T08:30"), undefined);
});

test("empty and whitespace-only values are recognized as unset by the parser", () => {
  assert.equal(parseLegacyPollDate(""), null);
  assert.equal(parseLegacyPollDate("   "), null);
});
