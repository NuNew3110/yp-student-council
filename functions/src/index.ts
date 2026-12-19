import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { buildNextVoteTally, normalizeSchoolEmail } from "./voting-utils";

if (getApps().length === 0) initializeApp();

const db = getFirestore();

function readPublishTime(data: Record<string, unknown>): Timestamp | null {
  if (data.publishAtTimestamp instanceof Timestamp) return data.publishAtTimestamp;
  if (typeof data.publishAt !== "string" || !data.publishAt.trim()) return null;

  // Older records saved datetime-local strings without a timezone. Treat those as UTC+7.
  const localValue = data.publishAt.trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(localValue);
  const normalized = hasTimezone
    ? localValue
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localValue)
      ? `${localValue}:00+07:00`
      : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(localValue)
        ? `${localValue}+07:00`
        : localValue;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : Timestamp.fromDate(parsed);
}

/**
 * Publishes scheduled news after its saved Thailand-local publication time.
 * Supports older records that only contain the original publishAt string.
 */
export const publishScheduledNews = onSchedule(
  {
    schedule: "every 1 minutes",
    timeZone: "Asia/Bangkok",
    region: "asia-southeast1",
    maxInstances: 1,
    retryCount: 3,
  },
  async () => {
    const now = Timestamp.now();
    const scheduledNews = await db
      .collection("news")
      .where("status", "==", "scheduled")
      .get();

    const dueNews = scheduledNews.docs.filter((item) => {
      const publishTime = readPublishTime(item.data());
      return publishTime !== null && publishTime.toMillis() <= now.toMillis();
    });

    if (dueNews.length === 0) {
      logger.debug("No scheduled news is due for publication.");
      return;
    }

    // Stay below Firestore's 500-write batch limit.
    const dueBatch = dueNews.slice(0, 400);
    const batch = db.batch();
    for (const item of dueBatch) {
      batch.update(item.ref, {
        status: "published",
        visible: true,
        publishedAt: now,
        updatedAt: now,
        publicationSource: "scheduler",
      });
    }

    await batch.commit();
    logger.info("Scheduled news published.", { count: dueBatch.length });
  },
);


type SyncedHoliday = {
  date: string;
  title: string;
  sources: Array<"kapook" | "google">;
};

const GOOGLE_HOLIDAY_FEED =
  "https://calendar.google.com/calendar/ical/th.th%23holiday%40group.v.calendar.google.com/public/basic.ics";
const KAPOOK_MONTHS: Record<string, string> = {
  "มกราคม": "01", "กุมภาพันธ์": "02", "มีนาคม": "03", "เมษายน": "04",
  "พฤษภาคม": "05", "มิถุนายน": "06", "กรกฎาคม": "07", "สิงหาคม": "08",
  "กันยายน": "09", "ตุลาคม": "10", "พฤศจิกายน": "11", "ธันวาคม": "12",
};

function normalizeHolidayTitle(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("th-TH").replace(/[^ก-๙a-z0-9]/gi, "");
}

function allowedHolidayTitle(value: string): boolean {
  return !/(กัญชา|กัญชง|ไวน์|เบียร์|สุรา|แอลกอฮอล์|เครื่องดื่มมึนเมา)/i.test(value);
}

function decodeCalendarHtml(value: string): string {
  const named: Record<string, string> = {
    amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ",
    ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘",
    rdquo: "”", ldquo: "“",
  };
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const hex = code[1]?.toLowerCase() === "x";
      const number = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      try {
        return Number.isFinite(number) ? String.fromCodePoint(number) : entity;
      } catch {
        return entity;
      }
    }
    return named[code.toLowerCase()] ?? entity;
  });
}

function plainCalendarText(value: string): string {
  return decodeCalendarHtml(
    value.replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(?:p|div|span|a|li)>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  ).replace(/\s+/g, " ").trim();
}

function parseKapookDate(value: string): { date: string; matched: string } | null {
  const match = value.match(/(\d{1,2})\s*(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s*(25\d{2})/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = KAPOOK_MONTHS[match[2]];
  const year = Number(match[3]) - 543;
  const maxDay = new Date(Date.UTC(year, Number(month), 0)).getUTCDate();
  if (!month || day < 1 || day > maxDay) return null;
  return {
    date: String(year).padStart(4, "0") + "-" + month + "-" + String(day).padStart(2, "0"),
    matched: match[0],
  };
}

function parseKapookFeed(html: string): SyncedHoliday[] {
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, " ");
  const blocks = Array.from(cleaned.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)).map((match) => match[1]);
  const rows = new Map<string, SyncedHoliday>();

  for (const block of blocks) {
    const plain = plainCalendarText(block);
    const parsedDate = parseKapookDate(plain);
    if (!parsedDate) continue;
    const anchors = Array.from(block.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi))
      .map((match) => plainCalendarText(match[1]))
      .filter((title) => title && !parseKapookDate(title) && allowedHolidayTitle(title));
    const titles = anchors.length
      ? anchors
      : [plain.replace(parsedDate.matched, " ").replace(/[|/·•]/g, " ").replace(/\s+/g, " ").trim()];
    for (const title of titles) {
      if (!title || !allowedHolidayTitle(title)) continue;
      const key = parsedDate.date + "|" + normalizeHolidayTitle(title);
      if (!normalizeHolidayTitle(title) || rows.has(key)) continue;
      rows.set(key, { date: parsedDate.date, title, sources: ["kapook"] });
    }
  }

  // Fallback if Kapook changes its list markup.
  if (blocks.length === 0) {
    const plain = plainCalendarText(cleaned);
    const pattern = /(\d{1,2}\s*(?:มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s*25\d{2})/g;
    const matches = Array.from(plain.matchAll(pattern));
    matches.forEach((match, index) => {
      const begin = match.index ?? 0;
      const segment = plain.slice(begin, matches[index + 1]?.index ?? plain.length);
      const parsedDate = parseKapookDate(segment);
      if (!parsedDate) return;
      const title = segment.replace(parsedDate.matched, "").replace(/[|/·•]/g, " ").trim();
      if (!title || !allowedHolidayTitle(title)) return;
      const key = parsedDate.date + "|" + normalizeHolidayTitle(title);
      if (normalizeHolidayTitle(title) && !rows.has(key)) {
        rows.set(key, { date: parsedDate.date, title, sources: ["kapook"] });
      }
    });
  }
  return Array.from(rows.values());
}

function unescapeCalendarText(value: string): string {
  return value.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\").trim();
}

function parseGoogleHolidayFeed(raw: string): SyncedHoliday[] {
  const unfolded = raw.replace(/\r?\n[ \t]/g, "");
  const rows = new Map<string, SyncedHoliday>();
  for (const block of unfolded.split(/BEGIN:VEVENT/i).slice(1)) {
    const event = block.split(/END:VEVENT/i)[0] || "";
    const dateValue = event.match(/^DTSTART(?:;[^:]*)?:(.+)$/im)?.[1]?.trim();
    const titleValue = event.match(/^SUMMARY(?:;[^:]*)?:(.*)$/im)?.[1];
    const dateMatch = dateValue?.match(/^(\d{4})(\d{2})(\d{2})/);
    const title = titleValue ? unescapeCalendarText(titleValue) : "";
    if (!dateMatch || !title || !allowedHolidayTitle(title)) continue;
    const date = dateMatch[1] + "-" + dateMatch[2] + "-" + dateMatch[3];
    const key = date + "|" + normalizeHolidayTitle(title);
    if (!normalizeHolidayTitle(title)) continue;
    rows.set(key, { date, title, sources: ["google"] });
  }
  return Array.from(rows.values());
}

function mergeHolidaySources(groups: SyncedHoliday[][]): SyncedHoliday[] {
  const merged = new Map<string, SyncedHoliday>();
  for (const item of groups.flat()) {
    const key = item.date + "|" + normalizeHolidayTitle(item.title);
    const previous = merged.get(key);
    if (!previous) {
      merged.set(key, { ...item, sources: [...item.sources] });
    } else {
      previous.sources = Array.from(new Set([...previous.sources, ...item.sources]));
    }
  }
  return Array.from(merged.values());
}

async function fetchKapookHolidays(year: number): Promise<{ items: SyncedHoliday[]; ok: boolean; status: number | null }> {
  const buddhistYear = year + 543;
  const url = "https://calendar.kapook.com/" + buddhistYear + "/important";
  try {
    const response = await fetch(url, {
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (compatible; YPStudentCouncilCalendar/1.0)" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return { items: [], ok: false, status: response.status };
    const items = parseKapookFeed(await response.text());
    return { items, ok: items.length > 0, status: response.status };
  } catch (error) {
    logger.warn("Kapook calendar fetch failed.", { year: buddhistYear, error: String(error) });
    return { items: [], ok: false, status: null };
  }
}

async function fetchGoogleHolidays(): Promise<{ items: SyncedHoliday[]; ok: boolean; status: number | null }> {
  try {
    const response = await fetch(GOOGLE_HOLIDAY_FEED, {
      headers: { Accept: "text/calendar" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return { items: [], ok: false, status: response.status };
    const items = parseGoogleHolidayFeed(await response.text());
    return { items, ok: items.length > 0, status: response.status };
  } catch (error) {
    logger.warn("Google Calendar fetch failed.", { error: String(error) });
    return { items: [], ok: false, status: null };
  }
}

/**
 * Checks Kapook (primary) and Google Calendar (supplementary) every day.
 * Matching date/title entries are merged. Missing or failed feeds never delete
 * existing records, and manual/admin-locked records are never overwritten.
 */
export const syncCalendarHolidays = onSchedule(
  {
    schedule: "every day 03:20",
    timeZone: "Asia/Bangkok",
    region: "asia-southeast1",
    maxInstances: 1,
    retryCount: 3,
  },
  async () => {
    const bangkokYear = Number(new Intl.DateTimeFormat("en", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
    }).format(new Date()));

    const years = Array.from({ length: 6 }, (_, index) => bangkokYear - 1 + index);
    const [kapookResults, googleResult] = await Promise.all([
      Promise.all(years.map(fetchKapookHolidays)),
      fetchGoogleHolidays(),
    ]);

    const kapookItems = kapookResults.flatMap((result) => result.items);
    const googleItems = googleResult.items;
    const allItems = mergeHolidaySources([kapookItems, googleItems]);
    const kapookOk = kapookResults.some((result) => result.ok);
    const googleOk = googleResult.ok;

    if (!kapookOk && !googleOk) {
      const failedAt = Timestamp.now();
      await db.collection("calendarSyncStatus").doc("holidays").set({
        lastCheckedAt: failedAt,
        status: "failed",
        kapook: {
          ok: false,
          years: years.map((year) => year + 543),
          successfulYears: [],
          received: 0,
          errors: kapookResults.map((result, index) => ({ year: years[index] + 543, status: result.status })),
        },
        google: { ok: false, received: 0, status: googleResult.status },
        message: "Both calendar sources failed or returned no parseable events. Existing holidays were preserved.",
      }, { merge: true });
      throw new Error("Both Kapook and Google Calendar feeds failed; existing records were preserved.");
    }

    // Read once so legacy Google UID-based records can be matched and enriched
    // instead of creating duplicate entries when Kapook contains the same event.
    const existingSnapshot = await db.collection("calendarHolidays").get();
    const existingByKey = new Map<string, FirebaseFirestore.QueryDocumentSnapshot[]>();
    for (const doc of existingSnapshot.docs) {
      const data = doc.data();
      if (typeof data.date !== "string" || typeof data.title !== "string") continue;
      const key = data.date + "|" + normalizeHolidayTitle(data.title);
      const matches = existingByKey.get(key) || [];
      matches.push(doc);
      existingByKey.set(key, matches);
    }

    const now = Timestamp.now();
    const { createHash } = await import("node:crypto");
    let created = 0;
    let updated = 0;
    let unchanged = 0;
    let protectedCount = 0;
    let writesInBatch = 0;
    let batch = db.batch();

    for (const item of allItems) {
      const key = item.date + "|" + normalizeHolidayTitle(item.title);
      const existingMatches = existingByKey.get(key) || [];
      const matched = existingMatches.find((doc) => {
        const data = doc.data();
        return data.origin === "manual" || data.adminOverride === true || data.sourceLocked === true;
      }) || existingMatches[0];

      const ref = matched?.ref || db.collection("calendarHolidays").doc(
        "auto_" + createHash("sha256").update(key).digest("hex").slice(0, 40),
      );
      const previous = matched?.data() || {};

      if (previous.origin === "manual" || previous.adminOverride === true || previous.sourceLocked === true) {
        protectedCount += 1;
        continue;
      }

      const previousSources = Array.isArray(previous.sources) ? previous.sources : [];
      const sources = Array.from(new Set([...previousSources, ...item.sources]));
      const changed =
        !matched ||
        previous.date !== item.date ||
        previous.title !== item.title ||
        previous.visible !== true ||
        previous.status !== "approved" ||
        previous.origin !== "source" ||
        JSON.stringify([...previousSources].sort()) !== JSON.stringify([...sources].sort());

      if (!changed) {
        unchanged += 1;
        continue;
      }

      batch.set(ref, {
        date: item.date,
        title: item.title,
        category: "important-day",
        status: "approved",
        visible: true,
        origin: "source",
        sourceId: key,
        sources,
        sourceName: sources.includes("kapook") && sources.includes("google")
          ? "Kapook + Google Calendar"
          : sources.includes("kapook") ? "Kapook" : "Google Calendar",
        sourceUrl: sources.includes("kapook")
          ? "https://calendar.kapook.com/" + (Number(item.date.slice(0, 4)) + 543) + "/important"
          : GOOGLE_HOLIDAY_FEED,
        sourceSyncedAt: now,
        updatedAt: now,
        ...(matched ? {} : { createdAt: now }),
      }, { merge: true });

      writesInBatch += 1;
      if (matched) updated += 1;
      else created += 1;

      if (writesInBatch >= 400) {
        await batch.commit();
        batch = db.batch();
        writesInBatch = 0;
      }
    }

    if (writesInBatch > 0) await batch.commit();

    await db.collection("calendarSyncStatus").doc("holidays").set({
      lastCheckedAt: now,
      status: kapookOk && googleOk ? "success" : "partial",
      range: { fromYear: years[0] + 543, toYear: years[years.length - 1] + 543 },
      kapook: {
        ok: kapookOk,
        years: years.map((year) => year + 543),
        successfulYears: years.filter((_, index) => kapookResults[index].ok).map((year) => year + 543),
        received: kapookItems.length,
        countsByYear: kapookResults.map((result, index) => ({
          year: years[index] + 543,
          received: result.items.length,
          ok: result.ok,
          httpStatus: result.status,
        })),
      },
      google: { ok: googleOk, received: googleItems.length, httpStatus: googleResult.status },
      mergedReceived: allItems.length,
      created,
      updated,
      unchanged,
      protected: protectedCount,
      message: kapookOk && googleOk
        ? "Both calendar sources checked successfully."
        : "One source was unavailable; successful source data was synchronized and existing records were preserved.",
    }, { merge: true });

    logger.info("Kapook and Google holiday calendars synchronized.", {
      kapookReceived: kapookItems.length,
      googleReceived: googleItems.length,
      mergedReceived: allItems.length,
      created,
      updated,
      unchanged,
      protected: protectedCount,
      kapookOk,
      googleOk,
    });
  },
);


function parseBangkokDateTime(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const raw = value.trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const normalized = hasTimezone
    ? raw
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)
      ? `${raw}:00+07:00`
      : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)
        ? `${raw}+07:00`
        : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Accepts one vote from one verified school Google account per poll.
 * The voter record intentionally stores no selected option; only aggregate
 * counts are public, so individual choices cannot be read back.
 */
export const castVote = onCall(
  { region: "asia-southeast1", maxInstances: 20 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบด้วยอีเมลโรงเรียนก่อนลงคะแนน");
    }

    let email: string;
    try {
      email = normalizeSchoolEmail(request.auth.token.email, request.auth.token.email_verified);
    } catch {
      throw new HttpsError(
        "permission-denied",
        "ระบบนี้อนุญาตเฉพาะบัญชีอีเมลโรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th)",
      );
    }

    const pollId = typeof request.data?.pollId === "string" ? request.data.pollId.trim() : "";
    const optionIndex = request.data?.optionIndex;
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(pollId) || !Number.isSafeInteger(optionIndex) || optionIndex < 0) {
      throw new HttpsError("invalid-argument", "ข้อมูลการลงคะแนนไม่ถูกต้อง");
    }

    const pollRef = db.collection("polls").doc(pollId);
    const eligibleRef = pollRef.collection("eligibleVoters").doc(email);
    const voterRef = pollRef.collection("voters").doc(request.auth.uid);

    await db.runTransaction(async (transaction) => {
      const pollSnapshot = await transaction.get(pollRef);
      if (!pollSnapshot.exists) {
        throw new HttpsError("not-found", "ไม่พบหัวข้อโหวตนี้");
      }

      const poll = pollSnapshot.data() || {};
      if (poll.status !== "open" || poll.visible === false) {
        throw new HttpsError("failed-precondition", "หัวข้อนี้ไม่ได้เปิดรับคะแนน");
      }

      const now = new Date();
      const startAt = poll.startAtTs instanceof Timestamp ? poll.startAtTs.toDate() : parseBangkokDateTime(poll.startAt);
      const endAt = poll.endAtTs instanceof Timestamp ? poll.endAtTs.toDate() : parseBangkokDateTime(poll.endAt);
      if (poll.startAt && !startAt) {
        throw new HttpsError("failed-precondition", "เวลาเริ่มรับคะแนนของหัวข้อนี้ไม่ถูกต้อง");
      }
      if (poll.endAt && !endAt) {
        throw new HttpsError("failed-precondition", "เวลาปิดรับคะแนนของหัวข้อนี้ไม่ถูกต้อง");
      }
      if (startAt && now < startAt) {
        throw new HttpsError("failed-precondition", "ยังไม่ถึงเวลาเปิดรับคะแนน");
      }
      if (endAt && now >= endAt) {
        throw new HttpsError("failed-precondition", "หมดเวลารับคะแนนแล้ว");
      }

      const [eligibleSnapshot, voterSnapshot] = await Promise.all([
        transaction.get(eligibleRef),
        transaction.get(voterRef),
      ]);
      const approvedEmail = String(eligibleSnapshot.data()?.email || "").trim().toLowerCase();
      if (!eligibleSnapshot.exists || eligibleSnapshot.data()?.active !== true || approvedEmail !== email) {
        throw new HttpsError("permission-denied", "บัญชีนี้ไม่มีรายชื่อเป็นผู้มีสิทธิ์ในหัวข้อโหวตนี้");
      }
      if (voterSnapshot.exists) {
        throw new HttpsError("already-exists", "บัญชีนี้ใช้สิทธิ์ในหัวข้อนี้ไปแล้ว");
      }

      let tally: ReturnType<typeof buildNextVoteTally>;
      try {
        tally = buildNextVoteTally(poll.options, poll.counts, optionIndex);
      } catch (error) {
        throw new HttpsError(
          "failed-precondition",
          error instanceof Error ? error.message : "ข้อมูลคะแนนของหัวข้อนี้ไม่ถูกต้อง",
        );
      }

      // Store no email or selected option in the participation marker.
      transaction.create(voterRef, { createdAt: FieldValue.serverTimestamp() });
      transaction.update(pollRef, {
        counts: tally.counts,
        voteCount: tally.voteCount,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    return { ok: true };
  },
);

/**
 * Returns only the signed-in student's own participation status for one poll.
 * No selected option or other voter's information is ever returned.
 */


/**
 * Deletes a closed poll and its voter participation markers.
 * Only active administrators may perform this destructive action.
 */
export const deletePoll = onCall(
  { region: "asia-southeast1", maxInstances: 5 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบผู้ดูแลระบบก่อนลบหัวข้อโหวต");
    }

    const adminSnapshot = await db.collection("adminMembers").doc(request.auth.uid).get();
    if (!adminSnapshot.exists || adminSnapshot.data()?.active !== true) {
      throw new HttpsError("permission-denied", "คุณไม่มีสิทธิ์ลบหัวข้อโหวต");
    }

    const pollId = typeof request.data?.pollId === "string" ? request.data.pollId.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(pollId)) {
      throw new HttpsError("invalid-argument", "รหัสหัวข้อโหวตไม่ถูกต้อง");
    }

    const pollRef = db.collection("polls").doc(pollId);
    const pollSnapshot = await pollRef.get();
    if (!pollSnapshot.exists) {
      throw new HttpsError("not-found", "ไม่พบหัวข้อโหวตนี้");
    }
    if (pollSnapshot.data()?.status === "open") {
      throw new HttpsError("failed-precondition", "กรุณาปิดรับโหวตก่อนลบหัวข้อนี้");
    }

    // Re-check and mark atomically so neither a vote nor a concurrent reopen can
    // race the paged cleanup after the initial read.
    await db.runTransaction(async (transaction) => {
      const latest = await transaction.get(pollRef);
      if (!latest.exists) throw new HttpsError("not-found", "ไม่พบหัวข้อโหวตนี้");
      if (latest.data()?.status === "open") {
        throw new HttpsError("failed-precondition", "กรุณาปิดรับโหวตก่อนลบหัวข้อนี้");
      }
      transaction.update(pollRef, {
        status: "deleting",
        visible: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    // Firestore does not cascade-delete subcollections when a parent document
    // is deleted. Remove participation and private eligibility records in bounded batches.
    const deleted = { voters: 0, eligibleVoters: 0 };
    for (const collectionName of ["voters", "eligibleVoters"] as const) {
      while (true) {
        const snapshot = await pollRef.collection(collectionName).limit(400).get();
        if (snapshot.empty) break;
        const batch = db.batch();
        snapshot.docs.forEach((item) => batch.delete(item.ref));
        await batch.commit();
        deleted[collectionName] += snapshot.size;
      }
    }

    await pollRef.delete();
    logger.info("Closed poll deleted by administrator", {
      pollId,
      deletedVoters: deleted.voters,
      deletedEligibleVoters: deleted.eligibleVoters,
      uid: request.auth.uid,
    });
    return { ok: true, deletedVoters: deleted.voters, deletedEligibleVoters: deleted.eligibleVoters };
  },
);

export const getVoteStatus = onCall(
  { region: "asia-southeast1", maxInstances: 20 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบด้วยอีเมลโรงเรียนก่อนตรวจสอบสิทธิ์");
    }
    let email: string;
    try {
      email = normalizeSchoolEmail(request.auth.token.email, request.auth.token.email_verified);
    } catch {
      throw new HttpsError("permission-denied", "ระบบนี้อนุญาตเฉพาะบัญชีอีเมลโรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th)");
    }
    const pollId = typeof request.data?.pollId === "string" ? request.data.pollId.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(pollId)) {
      throw new HttpsError("invalid-argument", "รหัสหัวข้อโหวตไม่ถูกต้อง");
    }
    const pollRef = db.collection("polls").doc(pollId);
    const [pollSnapshot, eligibleSnapshot, voterSnapshot] = await Promise.all([
      pollRef.get(),
      pollRef.collection("eligibleVoters").doc(email).get(),
      pollRef.collection("voters").doc(request.auth.uid).get(),
    ]);
    if (!pollSnapshot.exists) throw new HttpsError("not-found", "ไม่พบหัวข้อโหวตนี้");
    const approvedEmail = String(eligibleSnapshot.data()?.email || "").trim().toLowerCase();
    if (!eligibleSnapshot.exists || eligibleSnapshot.data()?.active !== true || approvedEmail !== email) {
      throw new HttpsError("permission-denied", "บัญชีนี้ไม่มีรายชื่อเป็นผู้มีสิทธิ์ในหัวข้อโหวตนี้");
    }
    return { hasVoted: voterSnapshot.exists };
  },
);
