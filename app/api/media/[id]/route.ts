import { NextResponse } from "next/server";
import { getDriveImage } from "@/lib/server/google-drive";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(id)) return new NextResponse("Not found", { status: 404 });
    const image = await getDriveImage(id);
    if (!image.body) return new NextResponse("Image unavailable", { status: 502 });
    return new Response(image.body, {
      headers: {
        "Content-Type": image.mimeType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400, stale-if-error=604800",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch (error) {
    const code = (error as { code?: unknown })?.code;
    console.error("Google Drive media request failed", {
      code: typeof code === "string" && /^drive-[a-z0-9_-]+$/.test(code) ? code : "drive-request-failed",
    });
    return new NextResponse("Image unavailable", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
