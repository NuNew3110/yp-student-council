import { NextResponse } from "next/server";
import { DriveError, getDriveImage } from "@/lib/server/google-drive";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    if (!/^[a-zA-Z0-9_-]{10,}$/.test(id)) {
      return new NextResponse("Not found", { status: 404 });
    }

    const image = await getDriveImage(id);

    if (!image.body) {
      return new NextResponse("Image unavailable", { status: 502 });
    }

    return new Response(image.body, {
      headers: {
        "Content-Type": image.mimeType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cross-Origin-Resource-Policy": "same-site",
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    const safeDetail = detail
      .replace(
        /(client_secret|refresh_token|access_token|private_key|assertion|GOOGLE_SERVICE_ACCOUNT_JSON)\s*[:=]\s*[^\s,;&]+/gi,
        "$1=[redacted]",
      )
      .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
      .slice(0, 400);

    console.error("[media] Drive image request failed:", safeDetail);

    const status = error instanceof DriveError ? error.status : 502;
    return new NextResponse("Image unavailable", {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
}
