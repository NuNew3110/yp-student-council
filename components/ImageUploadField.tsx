"use client";

import { useRef, useState } from "react";
import { auth } from "@/lib/firebase";

type ImageUploadFieldProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: string;
  hint?: string;
};

type PickerData = Record<string, unknown>;
type PickerView = { setMimeTypes: (mimeTypes: string) => void };
type PickerInstance = { setVisible: (visible: boolean) => void };
type PickerBuilder = {
  addView: (view: PickerView) => PickerBuilder;
  setOAuthToken: (token: string) => PickerBuilder;
  setDeveloperKey: (key: string) => PickerBuilder;
  setAppId: (appId: string) => PickerBuilder;
  setCallback: (callback: (data: PickerData) => void) => PickerBuilder;
  build: () => PickerInstance;
};
type GooglePickerApi = {
  Action: { PICKED: string };
  Response: { DOCUMENTS: string };
  Document: { ID: string };
  ViewId: { DOCS: string };
  View: new (viewId: string) => PickerView;
  PickerBuilder: new () => PickerBuilder;
};

declare global {
  interface Window {
    gapi?: { load: (api: string, callback: () => void) => void };
    google?: { picker?: GooglePickerApi };
  }
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const PICKER_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_PICKER_API_KEY || "";
const PICKER_APP_ID = process.env.NEXT_PUBLIC_GOOGLE_DRIVE_APP_ID || "";

function loadGooglePicker() {
  return new Promise<GooglePickerApi>((resolve, reject) => {
    const loadPicker = () => {
      if (!window.gapi) {
        reject(new Error("โหลด Google API ไม่สำเร็จ กรุณาลองอีกครั้ง"));
        return;
      }
      window.gapi.load("picker", () => {
        if (window.google?.picker) resolve(window.google.picker);
        else reject(new Error("ไม่สามารถเริ่ม Google Drive Picker ได้"));
      });
    };

    if (window.google?.picker) {
      resolve(window.google.picker);
      return;
    }

    if (window.gapi) {
      loadPicker();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-google-picker="true"]');
    if (existing) {
      existing.addEventListener("load", loadPicker, { once: true });
      existing.addEventListener("error", () => reject(new Error("โหลด Google Picker ไม่สำเร็จ")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.async = true;
    script.defer = true;
    script.dataset.googlePicker = "true";
    script.onload = loadPicker;
    script.onerror = () => reject(new Error("โหลด Google Picker ไม่สำเร็จ"));
    document.head.appendChild(script);
  });
}

export default function ImageUploadField({ label, value, onChange, folder, hint }: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [error, setError] = useState("");

  function chooseFile() {
    setError("");
    inputRef.current?.click();
  }

  async function chooseFromDrive() {
    if (!PICKER_API_KEY || !PICKER_APP_ID) {
      setError("ยังไม่ได้ตั้งค่า Google Picker API Key และ App ID ใน Preview");
      return;
    }

    const user = auth?.currentUser;
    if (!user) {
      setError("กรุณาเข้าสู่ระบบผู้ดูแลก่อนเลือกภาพจาก Google Drive");
      return;
    }

    setPickerLoading(true);
    setError("");
    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/drive/picker-token", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      });
      const result = await response.json() as { accessToken?: string; error?: string };
      if (!response.ok || !result.accessToken) {
        throw new Error(result.error || "ขอสิทธิ์เปิด Google Drive ไม่สำเร็จ");
      }

      const pickerApi = await loadGooglePicker();
      const view = new pickerApi.View(pickerApi.ViewId.DOCS);
      view.setMimeTypes("image/jpeg,image/png,image/webp,image/gif");

      const picker = new pickerApi.PickerBuilder()
        .addView(view)
        .setOAuthToken(result.accessToken)
        .setDeveloperKey(PICKER_API_KEY)
        .setAppId(PICKER_APP_ID)
        .setCallback((data) => {
          if (data.action === pickerApi.Action.PICKED) {
            const documents = data[pickerApi.Response.DOCUMENTS];
            const selected = Array.isArray(documents) ? documents[0] as Record<string, unknown> | undefined : undefined;
            const fileId = selected?.[pickerApi.Document.ID];
            if (typeof fileId === "string" && fileId) {
              onChange(`/api/media/${fileId}`);
            } else {
              setError("Google Drive ไม่ได้ส่งรหัสรูปภาพกลับมา กรุณาลองเลือกใหม่");
            }
          }
          setPickerLoading(false);
        })
        .build();

      picker.setVisible(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "เปิด Google Drive ไม่สำเร็จ");
      setPickerLoading(false);
    }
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

  const busy = uploading || pickerLoading;

  return (
    <div className="grid gap-2 text-sm font-medium text-[#34283a]">
      <span>{label}</span>
      {value ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#e7dce8] bg-[#fdfafd] p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="ตัวอย่างภาพที่เลือก" className="size-20 shrink-0 rounded-lg border border-[#eee6ef] bg-white object-cover" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#211C8A]">มีภาพพร้อมใช้งานแล้ว</p>
            <p className="mt-1 text-xs leading-5 text-[#817584]">ภาพนี้จัดเก็บใน Google Drive ของสภานักเรียน</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={chooseFile} disabled={busy} className="rounded-lg border border-[#e7dce8] px-3 py-1.5 text-xs font-semibold text-[#211C8A]">เปลี่ยนจากเครื่อง</button>
              {PICKER_API_KEY && PICKER_APP_ID && <button type="button" onClick={() => void chooseFromDrive()} disabled={busy} className="rounded-lg border border-[#e7dce8] px-3 py-1.5 text-xs font-semibold text-[#211C8A]">{pickerLoading ? "กำลังเปิด Drive..." : "เลือกจาก Google Drive"}</button>}
              <button type="button" onClick={() => onChange("")} disabled={busy} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700">นำภาพออก</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-2">
          <button type="button" onClick={chooseFile} disabled={busy} className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d9c6dc] bg-[#fdfafd] px-4 py-5 text-center transition hover:border-[#94007D] hover:bg-[#fff8fc] disabled:opacity-60">
            <span className="grid size-10 place-items-center rounded-full bg-[#FFECF5] text-xl text-[#94007D]">↑</span>
            <span className="font-semibold text-[#211C8A]">{uploading ? "กำลังอัปโหลด..." : "กดเพื่อเลือกรูปจากเครื่อง"}</span>
            <span className="text-xs font-normal text-[#817584]">JPG, PNG, WebP หรือ GIF · ไม่เกิน 10 MB</span>
          </button>
          {PICKER_API_KEY && PICKER_APP_ID && <button type="button" onClick={() => void chooseFromDrive()} disabled={busy} className="min-h-10 rounded-xl border border-[#e7dce8] bg-white px-4 py-2 text-xs font-semibold text-[#211C8A] disabled:opacity-60">{pickerLoading ? "กำลังเปิด Google Drive..." : "หรือเลือกภาพจาก Google Drive"}</button>}
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { void handleFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      {uploading && <div className="grid gap-1"><div className="h-2 overflow-hidden rounded-full bg-[#f1eaf2]"><div className="h-full rounded-full bg-[#94007D] transition-all" style={{ width: `${progress}%` }} /></div><span className="text-xs text-[#817584]">อัปโหลดแล้ว {progress}%</span></div>}
      {pickerLoading && <span className="text-xs font-normal text-[#817584]">กำลังเตรียมหน้าต่างเลือกไฟล์จาก Google Drive...</span>}
      {hint && <span className="text-xs font-normal leading-5 text-[#817584]">{hint}</span>}
      {error && <span role="alert" className="text-xs font-normal text-red-700">{error}</span>}
    </div>
  );
}
