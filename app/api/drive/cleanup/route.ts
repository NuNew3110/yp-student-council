import { DriveError, trashManagedImage, verifyActiveAdmin } from "@/lib/server/google-drive";

export const runtime = "nodejs";

// Keep in sync with the mediaUnlocked collections in firestore.rules.
const collections = ["settings", "academicYears", "uiTextOverrides", "pageContents", "news", "projects",
  "events", "albums", "policies", "achievements", "faqs", "faqCategories", "organizationGroups", "organizationMembers"];

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") return new Response(null, { status: 403 });
  try {
    const { uid } = await verifyActiveAdmin(request);
    if (process.env.SCYP_MEDIA_CLEANUP !== "true") return Response.json({ disabled: true }, { status: 503 });
    const { jobId } = await request.json().catch(() => ({})) || {};
    if (typeof jobId !== "string" || !/^[A-Za-z0-9]{20}$/.test(jobId)) return Response.json({}, { status: 400 });
    const base = `projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/databases/(default)/documents`;
    async function firestore(path: string, writes?: unknown[]) {
      const res = await fetch("https://firestore.googleapis.com/v1/" + base + path, {
        method: writes ? "POST" : "GET",
        headers: { Authorization: request.headers.get("authorization")!, "Content-Type": "application/json" },
        body: writes ? JSON.stringify({ writes }) : undefined, cache: "no-store", signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error("Firestore unavailable");
      return res.json();
    }
    const job = "/mediaCleanupJobs/" + jobId;
    const item = await firestore(job);
    const fileId = item.fields?.fileId?.stringValue;
    if (!item.updateTime || !/^[A-Za-z0-9_-]{10,150}$/.test(fileId || "")) throw new Error("Invalid job");
    const lease = base + "/mediaMaintenance/lease";
    const started = Date.now();
    let version = "";
    try {
      const result = await trashManagedImage(fileId, async () => {
        const lock = await firestore(":commit", [{
          update: { name: lease, fields: { owner: { stringValue: uid } } },
          updateTransforms: [{ fieldPath: "startedAt", setToServerValue: "REQUEST_TIME" }],
        }]);
        version = lock.writeResults[0].updateTime;
        if (!version) throw new Error("Missing lease");
        for (const name of collections) {
          let page = "";
          do {
            if (Date.now() - started > 40000) throw new Error("Scan timed out");
            const data = await firestore("/" + name + "?pageSize=200&pageToken=" + encodeURIComponent(page));
            if (JSON.stringify(data.documents || []).includes(fileId)) return false;
            page = data.nextPageToken;
          } while (page);
        }
        const current = await firestore("/mediaMaintenance/lease");
        if (current.updateTime !== version || Date.now() - started > 50000) throw new Error("Lease lost");
        return true;
      });
      await firestore(":commit", [{ delete: base + job, currentDocument: { updateTime: item.updateTime } }]);
      return Response.json({ result });
    } finally {
      if (version) await firestore(":commit", [{ delete: lease, currentDocument: { updateTime: version } }]);
    }
  } catch (error) {
    const status = error instanceof DriveError && [401,403].includes(error.status) ? error.status : 503;
    return Response.json({ error: "ดำเนินการไม่สำเร็จ กรุณาลองใหม่" }, { status });
  }
}
