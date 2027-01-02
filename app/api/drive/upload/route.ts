import { NextResponse } from "next/server";
import { DriveError, uploadImage, verifyActiveAdmin } from "@/lib/server/google-drive";

export const runtime = "nodejs";

const maxBytes = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_SCYP_READ_ONLY === "1") return new Response(null, { status: 403 });
  try {
    // Reject oversized requests before parsing multipart data into memory.
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > maxBytes + 1024 * 1024) {
      return NextResponse.json({ error: "ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB" }, { status: 413 });
    }

    await verifyActiveAdmin(request);
    const form = await request.formData();
    const file = form.get("file");
    const folder = String(form.get("folder") || "");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "ไม่พบไฟล์ภาพ" }, { status: 400 });
    }
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json({ error: "ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB" }, { status: 413 });
    }

    const uploaded = await uploadImage(file, folder);
    return NextResponse.json({
      id: uploaded.id,
      name: uploaded.name,
      url: `/api/media/${uploaded.id}`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "อัปโหลดภาพไม่สำเร็จ";
    const status = error instanceof DriveError
      ? error.status
      : message.includes("สิทธิ์ผู้ดูแล") || message.includes("เซสชัน") || message.includes("เข้าสู่ระบบ")
        ? 403
        : message.includes("รองรับเฉพาะ") || message.includes("ชนิดไฟล์")
          ? 415
          : message.includes("ขนาด") || message.includes("10 MB")
            ? 413
            : 500;
    // Do not return upstream provider responses or internal details to clients.
    const safeMessage = status >= 500
      ? error instanceof DriveError && error.code === "shared_drive_required"
        ? "ระบบอัปโหลดยังไม่พร้อมใช้งาน กรุณาตั้งค่า Shared Drive และสิทธิ์ Content Manager สำหรับ Service Account"
        : "อัปโหลดภาพไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
      : message;
    return NextResponse.json({ error: safeMessage }, { status });
  }
}
