import { NextResponse } from "next/server";
import { getDriveImage } from "@/lib/server/google-drive";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{10,}$/.test(id)) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const image = await getDriveImage(id);
    if (!image.body) {
      console.error("[api/media] Google Drive returned an empty image body", { fileId: id });
      return new NextResponse("Image unavailable", { status: 502 });
    }

    return new Response(image.body, {
      headers: {
        "Content-Type": image.mimeType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown media error";
    console.error("[api/media] Failed to load Google Drive image", { fileId: id, error: detail });

    const status = detail.includes("Google OAuth token refresh failed") ? 503
      : detail.includes("Google Drive ตอบกลับไม่สำเร็จ (404)") ? 404
      : detail.includes("Google Drive ตอบกลับไม่สำเร็จ (403)") ? 403
      : detail.includes("ไม่ใช่รูปภาพที่รองรับ") ? 415
      : 502;

    return new NextResponse("Image unavailable", {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
