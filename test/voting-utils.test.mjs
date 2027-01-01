import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertEligibleGoogleSchoolVoter,
  buildNextVoteTally,
  normalizeSchoolEmail,
} from "../functions/lib/voting-utils.js";

test("verified exact school email is normalized", () => {
  assert.equal(
    normalizeSchoolEmail(" Student@Yantakao.ac.th ", true),
    "student@yantakao.ac.th",
  );
});

test("unverified and lookalike email domains are rejected", () => {
  assert.throws(() => normalizeSchoolEmail("student@yantakao.ac.th", false));
  assert.throws(() => normalizeSchoolEmail("student@yantakao.ac.th.attacker.test", true));
  assert.throws(() => normalizeSchoolEmail("student@example.com", true));
});

test("tally builder supports polls with more than eight options", () => {
  const options = Array.from({ length: 12 }, (_, index) => `ตัวเลือก ${index + 1}`);
  const { counts, voteCount } = buildNextVoteTally(options, {}, 11);
  assert.equal(Object.keys(counts).length, 12);
  assert.equal(counts["11"], 1);
  assert.equal(voteCount, 1);
});

test("legacy option-name counts are migrated to numeric keys when recording a vote", () => {
  const { counts, voteCount } = buildNextVoteTally(
    ["Alpha", "Beta", "Gamma", "Delta"],
    { Alpha: 2, "1": 4, Gamma: 3 },
    3,
  );
  assert.deepEqual(counts, { "0": 2, "1": 4, "2": 3, "3": 1 });
  assert.equal(voteCount, 10);
});

test("invalid option counts and corrupt tallies are rejected", () => {
  assert.throws(() => buildNextVoteTally(["A", "B"], {}, 0));
  assert.throws(() => buildNextVoteTally(["A", "B", "C"], {}, 3));
  assert.throws(() => buildNextVoteTally(["A", "A", "C"], {}, 0));
  assert.throws(() => buildNextVoteTally(["A", "B", "C"], { "0": -1 }, 0));
  assert.throws(() => buildNextVoteTally(["A", "B", "C"], { "0": 1.5 }, 0));
  assert.throws(() => buildNextVoteTally(["A", "B", "C"], [1, 0, 0], 0));
  assert.throws(() => buildNextVoteTally(["A", "B", "C"], "corrupt", 0));
  assert.throws(() => buildNextVoteTally(["A", "B", "C"], { unexpected: 1 }, 0));
});

test("automatic voter eligibility accepts verified Google school accounts", () => {
  assert.equal(
    assertEligibleGoogleSchoolVoter({
      email: " Student01@Yantakao.ac.th ",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    }),
    "student01@yantakao.ac.th",
  );
});

test("automatic voter eligibility rejects non-Google, unverified, missing, and lookalike accounts", () => {
  assert.throws(() =>
    assertEligibleGoogleSchoolVoter({
      email: "student@yantakao.ac.th",
      email_verified: true,
      firebase: { sign_in_provider: "password" },
    }),
  );
  assert.throws(() =>
    assertEligibleGoogleSchoolVoter({
      email: "student@yantakao.ac.th",
      email_verified: true,
    }),
  );
  assert.throws(() =>
    assertEligibleGoogleSchoolVoter({
      email: "student@yantakao.ac.th",
      email_verified: false,
      firebase: { sign_in_provider: "google.com" },
    }),
  );
  assert.throws(() =>
    assertEligibleGoogleSchoolVoter({
      email: "student@evil-yantakao.ac.th",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    }),
  );
  assert.throws(() =>
    assertEligibleGoogleSchoolVoter({
      email: "",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    }),
  );
  assert.throws(() => assertEligibleGoogleSchoolVoter(undefined));
});
