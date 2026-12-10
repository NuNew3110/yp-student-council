import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { onSchedule } from "firebase-functions/v2/scheduler";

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
  sourceId: string;
  date: string;
  title: string;
};

function unescapeCalendarText(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

function parseHolidayFeed(raw: string): SyncedHoliday[] {
  const unfolded = raw.replace(/\r?\n[ \t]/g, "");
  const rows: SyncedHoliday[] = [];

  for (const block of unfolded.split(/BEGIN:VEVENT/i).slice(1)) {
    const event = block.split(/END:VEVENT/i)[0] || "";
    const uid = event.match(/^UID(?:;[^:]*)?:(.+)$/im)?.[1]?.trim();
    const dateValue = event.match(/^DTSTART(?:;[^:]*)?:(.+)$/im)?.[1]?.trim();
    const titleValue = event.match(/^SUMMARY(?:;[^:]*)?:(.*)$/im)?.[1];
    const dateMatch = dateValue?.match(/^(\d{4})(\d{2})(\d{2})/);
    const title = titleValue ? unescapeCalendarText(titleValue) : "";

    if (!dateMatch || !title) continue;
    const date = dateMatch[1] + "-" + dateMatch[2] + "-" + dateMatch[3];
    const sourceId = uid || date + "|" + title;
    rows.push({ sourceId, date, title });
  }

  return rows;
}

/**
 * Imports events from the Thai holidays iCalendar feed every day.
 * Source records publish automatically. Missing feed entries are never deleted,
 * and records marked as manual/admin-overridden are never overwritten.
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
    const feedUrl =
      "https://calendar.google.com/calendar/ical/th.th%23holiday%40group.v.calendar.google.com/public/basic.ics";
    const response = await fetch(feedUrl, {
      headers: { Accept: "text/calendar" },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      throw new Error("Thai holiday feed returned HTTP " + response.status);
    }

    const raw = await response.text();
    const holidays = parseHolidayFeed(raw);
    if (holidays.length === 0) {
      throw new Error("Thai holiday feed returned no parseable events; existing records were left unchanged.");
    }

    const { createHash } = await import("node:crypto");
    const now = Timestamp.now();
    let created = 0;
    let updated = 0;
    let protectedCount = 0;

    for (let offset = 0; offset < holidays.length; offset += 400) {
      const slice = holidays.slice(offset, offset + 400);
      const refs = slice.map((item) => {
        const key = createHash("sha256").update(item.sourceId).digest("hex").slice(0, 40);
        return db.collection("calendarHolidays").doc("auto_" + key);
      });
      const existing = await db.getAll(...refs);
      const batch = db.batch();
      let writes = 0;

      slice.forEach((item, index) => {
        const ref = refs[index];
        const snapshot = existing[index];
        const previous = snapshot.data() || {};

        if (
          previous.origin === "manual" ||
          previous.adminOverride === true ||
          previous.sourceLocked === true
        ) {
          protectedCount += 1;
          return;
        }

        const isNew = !snapshot.exists;
        const changed =
          isNew ||
          previous.date !== item.date ||
          previous.title !== item.title ||
          previous.visible !== true ||
          previous.status !== "approved";

        if (!changed) return;

        batch.set(
          ref,
          {
            date: item.date,
            title: item.title,
            category: "public-holiday",
            status: "approved",
            visible: true,
            origin: "source",
            sourceId: item.sourceId,
            sourceName: "Google Calendar — วันหยุดประเทศไทย",
            sourceUrl: feedUrl,
            sourceSyncedAt: now,
            updatedAt: now,
            ...(isNew ? { createdAt: now } : {}),
          },
          { merge: true },
        );
        writes += 1;
        if (isNew) created += 1;
        else updated += 1;
      });

      if (writes > 0) await batch.commit();
    }

    logger.info("Thai holiday calendar feed synchronized.", {
      received: holidays.length,
      created,
      updated,
      protected: protectedCount,
    });
  },
);
