import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { onSchedule } from "firebase-functions/v2/scheduler";

if (getApps().length === 0) initializeApp();

const db = getFirestore();

/**
 * Publishes scheduled news after its saved Thailand-local publication time.
 * The client cannot make scheduled news public just by reaching the selected time.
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
    const dueNews = await db
      .collection("news")
      .where("status", "==", "scheduled")
      .where("publishAtTimestamp", "<=", now)
      .limit(400)
      .get();

    if (dueNews.empty) {
      logger.debug("No scheduled news is due for publication.");
      return;
    }

    const batch = db.batch();
    for (const item of dueNews.docs) {
      batch.update(item.ref, {
        status: "published",
        visible: true,
        publishedAt: now,
        updatedAt: now,
        publicationSource: "scheduler",
      });
    }

    await batch.commit();
    logger.info("Scheduled news published.", { count: dueNews.size });
  },
);
