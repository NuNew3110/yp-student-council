"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

type ContactSettings = {
  instagramUrl: string; instagramHandle: string;
  facebookUrl: string; facebookName: string;
  tiktokUrl: string; tiktokHandle: string;
  lineUrl: string; lineHandle: string;
  email: string; location: string; hours: string;
};

const initial: ContactSettings = {
  instagramUrl: "#instagram", instagramHandle: "@yp.studentcouncil",
  facebookUrl: "#facebook", facebookName: "สภานักเรียน ร.ร.ย่านตาขาวฯ",
  tiktokUrl: "#tiktok", tiktokHandle: "@yp.council.official",
  lineUrl: "#line-add", lineHandle: "@ypstudentcouncil",
  email: "council@yantarath.ac.th",
  location: "อาคาร 1 ชั้น 1 โรงเรียนย่านตาขาวรัฐชนูปถัมภ์ จ.ตรัง",
  hours: "จันทร์ – ศุกร์ 11:50 – 12:40 น.",
};

const fields: { key: keyof ContactSettings; label: string; placeholder: string; hint: string }[] = [
  { key: "instagramUrl", label: "ลิงก์ Instagram", placeholder: "https://instagram.com/...", hint: "ลิงก์โปรไฟล์ Instagram แบบเต็ม" },
  { key: "instagramHandle", label: "ชื่อบัญชี Instagram", placeholder: "@ชื่อบัญชี", hint: "ข้อความที่แสดงใต้ชื่อ Instagram" },
  { key: "facebookUrl", label: "ลิงก์ Facebook Page", placeholder: "https://facebook.com/...", hint: "ลิงก์เพจ Facebook ของสภานักเรียน" },
  { key: "facebookName", label: "ชื่อเพจ Facebook", placeholder: "ชื่อเพจ", hint: "ชื่อที่แสดงบนการ์ด Facebook" },
  { key: "tiktokUrl", label: "ลิงก์ TikTok", placeholder: "https://tiktok.com/@...", hint: "ลิงก์โปรไฟล์ TikTok แบบเต็ม" },
  { key: "tiktokHandle", label: "ชื่อบัญชี TikTok", placeholder: "@ชื่อบัญชี", hint: "ข้อความที่แสดงใต้ชื่อ TikTok" },
  { key: "lineUrl", label: "ลิงก์เพิ่มเพื่อน LINE OA", placeholder: "https://lin.ee/...", hint: "ลิงก์เพิ่มเพื่อนหรือเปิด LINE Official Account" },
  { key: "lineHandle", label: "LINE Official Account ID", placeholder: "@ชื่อบัญชี", hint: "ข้อความ ID ที่แสดงบนการ์ด LINE" },
  { key: "email", label: "อีเมลติดต่อ", placeholder: "name@example.com", hint: "ใช้สร้างปุ่มส่งอีเมลอัตโนมัติ" },
  { key: "location", label: "สถานที่ตั้งห้องสภานักเรียน", placeholder: "อาคาร... ชั้น... โรงเรียน...", hint: "ที่อยู่หรือจุดติดต่อภายในโรงเรียน" },
  { key: "hours", label: "วันและเวลาทำการ", placeholder: "จันทร์–ศุกร์ เวลา ...", hint: "ช่วงเวลาที่นักเรียนสามารถเข้าติดต่อได้" },
];

const inputClass = "min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 text-sm outline-none focus:border-[#94007D]";

export default function AdminContactManager() {
  const [values, setValues] = useState<ContactSettings>(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!db) { setError("ยังไม่ได้เชื่อมต่อ Firebase"); setLoading(false); return; }
    return onSnapshot(doc(db, "settings", "global"), (snapshot) => {
      const saved = snapshot.data()?.contact as Partial<ContactSettings> | undefined;
      setValues({ ...initial, ...(saved || {}) });
      setLoading(false);
    }, (reason) => { setError(reason.message); setLoading(false); });
  }, []);

  function update(key: keyof ContactSettings, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db) return;
    for (const key of ["instagramUrl", "facebookUrl", "tiktokUrl", "lineUrl"] as const) {
      const value = values[key].trim();
      if (value && !/^https:\/\//i.test(value) && !value.startsWith("#")) {
        setError("ลิงก์ช่องทางโซเชียลต้องขึ้นต้นด้วย https://");
        return;
      }
    }
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setError("รูปแบบอีเมลไม่ถูกต้อง");
      return;
    }
    setSaving(true); setError(""); setNotice("");
    try {
      await setDoc(doc(db, "settings", "global"), {
        contact: values,
        contactUpdatedAt: serverTimestamp(),
      }, { merge: true });
      setNotice("บันทึกช่องทางติดต่อแล้ว หน้าเว็บไซต์จะอัปเดตข้อมูล");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally { setSaving(false); }
  }

  return (
    <section className="rounded-2xl border border-[#eee6ef] bg-white p-5 md:p-6">
      <p className="text-xs font-bold tracking-wide text-[#94007D]">CONTACT INFORMATION</p>
      <h2 className="mt-1 text-xl font-bold text-[#211C8A]">จัดการช่องทางติดต่อ</h2>
      <p className="mt-2 text-sm leading-6 text-[#817584]">แก้ไขลิงก์บัญชีโซเชียล ชื่อบัญชี อีเมล สถานที่ และเวลาทำการ โดยไม่ต้องแก้ไฟล์ HTML</p>
      <div className="mt-4 rounded-xl bg-[#fff8e9] p-3 text-xs leading-5 text-[#78591f]">
        ข้อมูลที่แสดงอยู่เป็นค่าเริ่มต้นจากต้นแบบเว็บไซต์ อาจยังไม่ใช่ช่องทางจริงของสภานักเรียน กรุณาตรวจสอบและแก้ไขให้ถูกต้องก่อนเผยแพร่
      </div>
      {loading ? <p className="py-8 text-sm text-[#817584]">กำลังโหลดข้อมูล...</p> : (
        <form onSubmit={save} className="mt-5 grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((field) => (
              <label key={field.key} className="grid gap-1.5 text-sm font-semibold text-[#34283a]">
                {field.label}
                <input className={inputClass} value={values[field.key]} onChange={(event) => update(field.key, event.target.value)} placeholder={field.placeholder} />
                <span className="text-xs font-normal text-[#817584]">{field.hint}</span>
              </label>
            ))}
          </div>
          <div className="rounded-xl border border-[#eee6ef] bg-[#faf8fb] p-4">
            <p className="text-sm font-bold text-[#211C8A]">ตัวอย่างข้อมูลที่จะแสดง</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {(["Instagram", "Facebook", "TikTok", "LINE OA"] as const).map((name) => <span key={name} className="rounded-full bg-white px-3 py-2 text-[#655a6b]">{name}</span>)}
            </div>
            <p className="mt-3 text-sm text-[#655a6b]">{values.location}</p>
            <p className="mt-1 text-sm text-[#655a6b]">{values.hours}</p>
            <p className="mt-1 text-sm text-[#94007D]">{values.email}</p>
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
          <div className="flex justify-end">
            <button disabled={saving} className="rounded-xl bg-[#94007D] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{saving ? "กำลังบันทึก..." : "บันทึกช่องทางติดต่อ"}</button>
          </div>
        </form>
      )}
    </section>
  );
}
