"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

type Branding = {
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
};

const defaults: Required<Branding> = {
  logoUrl: "",
  primaryColor: "#94007D",
  secondaryColor: "#211C8A",
  backgroundColor: "#FFECF5",
  textColor: "#241B2B",
  accentColor: "#FFFFFF",
};

const fields: { key: keyof Branding; label: string; description: string }[] = [
  { key: "primaryColor", label: "สีหลัก", description: "สีเด่นของปุ่ม ลิงก์ และองค์ประกอบสำคัญ" },
  { key: "secondaryColor", label: "สีรอง", description: "สีหัวข้อและองค์ประกอบรอง" },
  { key: "backgroundColor", label: "สีพื้นหลังอ่อน", description: "สีพื้นหลังส่วนที่เน้นหรือแถบประกอบ" },
  { key: "textColor", label: "สีข้อความ", description: "สีข้อความหลัก" },
  { key: "accentColor", label: "สีพื้น/สีตัด", description: "สีพื้นสว่างและองค์ประกอบตัดกัน" },
];

export default function AdminBrandingManager() {
  const [branding, setBranding] = useState<Required<Branding>>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!db) { setError("ยังไม่ได้เชื่อมต่อ Firebase"); setLoading(false); return; }
    return onSnapshot(doc(db, "settings", "global"), (snapshot) => {
      const stored = (snapshot.data()?.branding || {}) as Branding;
      setBranding({ ...defaults, ...stored });
      setLoading(false);
    }, (reason) => { setError(reason.message); setLoading(false); });
  }, []);

  function update<K extends keyof Branding>(key: K, value: string) {
    setBranding((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db) return;
    for (const field of fields) {
      const value = branding[field.key];
      if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)) {
        setError("กรุณาระบุรหัสสี HEX ให้ครบ 6 หลัก");
        return;
      }
    }
    if (branding.logoUrl && !/^https:\/\//i.test(branding.logoUrl)) {
      setError("ลิงก์ตราต้องเป็น URL ที่ขึ้นต้นด้วย https://");
      return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      await setDoc(doc(db, "settings", "global"), {
        branding: { ...branding },
        brandingUpdatedAt: serverTimestamp(),
      }, { merge: true });
      setNotice("บันทึกอัตลักษณ์เว็บไซต์แล้ว หน้าเว็บที่รองรับจะอัปเดตตามข้อมูลนี้");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "บันทึกไม่สำเร็จ");
    } finally { setSaving(false); }
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5 md:p-6">
        <p className="text-xs font-bold tracking-wide text-[#94007D]">WEBSITE BRANDING</p>
        <h2 className="mt-1 text-xl font-bold text-[#211C8A]">ตราสัญลักษณ์และโทนสีเว็บไซต์</h2>
        <p className="mt-2 text-sm leading-6 text-[#817584]">เปลี่ยนตราและชุดสีหลักได้จากหลังบ้าน โดยไม่ต้องแก้ไฟล์โค้ด ค่าที่บันทึกจะถูกใช้กับหน้า Stitch ที่เชื่อมระบบอัตลักษณ์ไว้</p>
        {loading ? <p className="py-8 text-sm text-[#817584]">กำลังโหลดค่าปัจจุบัน...</p> : (
          <form onSubmit={save} className="mt-5 grid gap-5">
            <label className="grid gap-2 text-sm font-semibold text-[#34283a]">
              URL รูปตราสภานักเรียน
              <input value={branding.logoUrl} onChange={(event) => update("logoUrl", event.target.value)} placeholder="https://.../yp-council-logo.png" className="min-h-11 rounded-xl border border-[#e7dce8] px-3.5 font-normal outline-none focus:border-[#94007D]" />
              <span className="text-xs font-normal leading-5 text-[#817584]">รุ่นนี้ใช้ลิงก์รูปภาพ HTTPS ก่อน แนะนำไฟล์ PNG หรือ SVG ที่พื้นหลังโปร่งใส ควรใช้ URL ของไฟล์รูปโดยตรง</span>
            </label>
            {branding.logoUrl && (
              <div className="flex items-center gap-4 rounded-xl border border-dashed border-[#dfd0e1] p-4">
                <div className="grid size-20 place-items-center rounded-xl bg-[#faf8fb] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={branding.logoUrl} alt="ตัวอย่างตราสภานักเรียน" className="max-h-full max-w-full object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                </div>
                <span className="text-xs text-[#817584]">ตัวอย่างตราที่จะนำไปใช้บนหน้าเว็บ</span>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <label key={field.key} className="grid gap-2 rounded-xl border border-[#eee6ef] p-3 text-sm font-semibold text-[#34283a]">
                  {field.label}
                  <span className="text-xs font-normal text-[#817584]">{field.description}</span>
                  <div className="flex items-center gap-3">
                    <input aria-label={field.label} type="color" value={branding[field.key]} onChange={(event) => update(field.key, event.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
                    <input value={branding[field.key]} onChange={(event) => update(field.key, event.target.value)} className="min-h-10 min-w-0 flex-1 rounded-lg border border-[#e7dce8] px-3 font-mono text-sm uppercase" />
                  </div>
                </label>
              ))}
            </div>
            <div className="rounded-2xl border border-[#eee6ef] p-4" style={{ backgroundColor: branding.backgroundColor, color: branding.textColor }}>
              <p className="text-xs font-bold opacity-70">LIVE COLOR PREVIEW</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="rounded-lg px-4 py-2 text-sm font-bold" style={{ backgroundColor: branding.primaryColor, color: branding.accentColor }}>ปุ่มตัวอย่าง</span>
                <span className="text-sm font-bold" style={{ color: branding.secondaryColor }}>หัวข้อตัวอย่าง</span>
                <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: branding.accentColor, color: branding.primaryColor }}>ป้ายกำกับ</span>
              </div>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
            <div className="flex justify-end">
              <button disabled={saving} className="rounded-xl bg-[#94007D] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{saving ? "กำลังบันทึก..." : "บันทึกตราและโทนสี"}</button>
            </div>
          </form>
        )}
      </section>
      <div className="rounded-xl bg-[#fff8e9] p-4 text-xs leading-6 text-[#78591f]">
        ข้อควรทราบ: การเปลี่ยนตราจะทำงานกับรูปที่ระบุ alt ว่า “ตราสภานักเรียน” และการเปลี่ยนสีจะปรับค่าสีเดิมของชุดสี Y.P. ในหน้า Stitch ที่เชื่อมไว้ ไม่ได้แก้สีในภาพหรือภาพพื้นหลัง และควรตรวจสอบทุกหน้า Desktop/Mobile ก่อนใช้งานจริง
      </div>
    </div>
  );
}
