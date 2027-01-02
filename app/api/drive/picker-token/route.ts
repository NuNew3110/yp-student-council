import { NextResponse } from "next/server";
import { DriveError, getPickerAccessToken, verifyActiveAdmin } from "@/lib/server/google-drive";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") return new Response(null, { status: 403 });
  try {
    await verifyActiveAdmin(request);
    const accessToken = await getPickerAccessToken();
    return NextResponse.json(
      { accessToken },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "เปิด Google Drive ไม่สำเร็จ";
    const status = error instanceof DriveError
      ? error.status
      : message.includes("เข้าสู่ระบบ") || message.includes("เซสชัน")
        ? 401
        : message.includes("สิทธิ์ผู้ดูแล")
          ? 403
          : 500;
    const safeMessage = status >= 500 ? "เปิด Google Drive ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" : message;
    return NextResponse.json({ error: safeMessage }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
