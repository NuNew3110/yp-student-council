import { Timestamp } from "firebase-admin/firestore";

function validDateParts(year, month, day, hour, minute, second) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    && hour <= 23
    && minute <= 59
    && second <= 59;
}

/**
 * Parse old datetime-local strings as Thailand time (UTC+7). Strings that
 * already carry a timezone retain that explicit offset. Ambiguous formats
 * and invalid calendar values are rejected for manual review.
 */
export function parseLegacyPollDate(value) {
  if (typeof value !== "string" || value.trim() === "") return null;
  const input = value.trim();
  const match = input.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/i,
  );
  if (!match) return undefined;

  const [, yearText, monthText, dayText, hourText = "00", minuteText = "00", secondText = "00", , timezone] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (!validDateParts(year, month, day, hour, minute, second)) return undefined;
  if (timezone && !/^z$/i.test(timezone)) {
    const offset = timezone.match(/^[+-](\d{2}):?(\d{2})$/);
    if (!offset) return undefined;
    const offsetHour = Number(offset[1]);
    const offsetMinute = Number(offset[2]);
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return undefined;
  }

  let normalized = input;
  if (!timezone) {
    if (!input.includes("T")) normalized += "T00:00:00";
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)) normalized += ":00";
    normalized += "+07:00";
  }
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? undefined : Timestamp.fromDate(date);
}
