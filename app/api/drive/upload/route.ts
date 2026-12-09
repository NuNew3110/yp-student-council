import { NextResponse } from "next/server";
import { uploadImage, verifyActiveAdmin } from "@/lib/server/google-drive";

export const runtime = "nodejs";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const maxBytes = 10 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    await verifyActiveAdmin(request);
    const form = await request.formData();
    const file = form.get("file");
    const folder = String(form.get("folder") || "");
    if (!(file instanceof File)) return NextResponse.json({ error: "ไม่พบไฟล์ภาพ" }, { status: 400 });
    if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "รองรับเฉพาะ JPG, PNG, WebP และ GIF" }, { status: 415 });
    if (file.size <= 0 || file.size > maxBytes) return NextResponse.json({ error: "ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB" }, { status: 413 });

    const uploaded = await uploadImage(file, folder);
    return NextResponse.json({ id: uploaded.id, name: uploaded.name, url: `/api/media/${uploaded.id}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : "อัปโหลดภาพไม่สำเร็จ";
    const status = message.includes("สิทธิ์ผู้ดูแล") || message.includes("เซสชัน") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
