"use client";

import { useRef, useState } from "react";
import { auth } from "@/lib/firebase";
import { resolvePublicImageUrl } from "@/lib/public-image-url.mjs";

type ImageUploadFieldProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: string;
  hint?: string;
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export default function ImageUploadField({ label, value, onChange, folder, hint }: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  function chooseFile() {
    setError("");
    inputRef.current?.click();
  }

  async function handleFile(file?: File) {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("รองรับเฉพาะไฟล์ JPG, PNG, WebP และ GIF");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB");
      return;
    }
    const user = auth?.currentUser;
    if (!user) {
      setError("กรุณาเข้าสู่ระบบผู้ดูแลก่อนอัปโหลดภาพ");
      return;
    }

    setUploading(true);
    setProgress(0);
    setError("");
    try {
      const idToken = await user.getIdToken();
      await new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", "/api/drive/upload");
        request.setRequestHeader("Authorization", `Bearer ${idToken}`);
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
        };
        request.onerror = () => reject(new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ"));
        request.onload = () => {
          let result: { url?: string; error?: string } = {};
          try { result = JSON.parse(request.responseText); } catch { /* invalid response */ }
          if (request.status >= 200 && request.status < 300 && result.url) {
            onChange(result.url);
            resolve();
          } else {
            reject(new Error(result.error || "อัปโหลดภาพไม่สำเร็จ"));
          }
        };
        const data = new FormData();
        data.append("file", file);
        data.append("folder", folder);
        request.send(data);
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "อัปโหลดภาพไม่สำเร็จ");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-2 text-sm font-medium text-[#34283a]">
      <span>{label}</span>
      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#e7dce8] bg-[#fdfafd] p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolvePublicImageUrl(value)} alt="ตัวอย่างภาพที่เลือก" className="size-20 shrink-0 rounded-lg border border-[#eee6ef] bg-white object-cover" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#211C8A]">มีภาพพร้อมใช้งานแล้ว</p>
            <p className="mt-1 text-xs leading-5 text-[#817584]">ภาพนี้จัดเก็บใน Google Drive ของสภานักเรียน</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={chooseFile} disabled={uploading} className="rounded-lg border border-[#e7dce8] px-3 py-1.5 text-xs font-semibold text-[#211C8A]">เปลี่ยนภาพ</button>
              <button type="button" onClick={() => onChange("")} disabled={uploading} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700">นำภาพออก</button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={chooseFile} disabled={uploading} className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d9c6dc] bg-[#fdfafd] px-4 py-5 text-center transition hover:border-[#94007D] hover:bg-[#fff8fc] disabled:opacity-60">
          <span className="grid size-10 place-items-center rounded-full bg-[#FFECF5] text-xl text-[#94007D]">↑</span>
          <span className="font-semibold text-[#211C8A]">{uploading ? "กำลังอัปโหลด..." : "กดเพื่อเลือกรูปจากเครื่อง"}</span>
          <span className="text-xs font-normal text-[#817584]">JPG, PNG, WebP หรือ GIF · ไม่เกิน 10 MB</span>
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { void handleFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      {uploading && <div className="grid gap-1"><div className="h-2 overflow-hidden rounded-full bg-[#f1eaf2]"><div className="h-full rounded-full bg-[#94007D] transition-all" style={{ width: `${progress}%` }} /></div><span className="text-xs text-[#817584]">อัปโหลดแล้ว {progress}%</span></div>}
      {hint && <span className="text-xs font-normal leading-5 text-[#817584]">{hint}</span>}
      {error && <span role="alert" className="text-xs font-normal text-red-700">{error}</span>}
    </div>
  );
}
