import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { onSchedule } from "firebase-functions/v2/scheduler";

if (getApps().length === 0) initializeApp();

const db = getFirestore();

function readPublishTime(data: FirebaseFirestore.DocumentData): Timestamp | null {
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
