import { NextResponse } from "next/server";
import { getPickerAccessToken, verifyActiveAdmin } from "@/lib/server/google-drive";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await verifyActiveAdmin(request);
    const accessToken = await getPickerAccessToken();
    return NextResponse.json(
      { accessToken },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "เปิด Google Drive ไม่สำเร็จ";
    const status = message.includes("สิทธิ์ผู้ดูแล") || message.includes("เซสชัน") ? 403 : 500;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
