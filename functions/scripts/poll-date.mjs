import { Timestamp } from "firebase-admin/firestore";
import { parsePollDate } from "../../lib/poll-date.mjs";

/**
 * Parse old datetime-local strings as Thailand time (UTC+7). Strings that
 * already carry a timezone retain that explicit offset. Ambiguous formats
 * and invalid calendar values are rejected for manual review.
 */
export function parseLegacyPollDate(value) {
  const date = parsePollDate(value);
  return date instanceof Date ? Timestamp.fromDate(date) : date;
}
