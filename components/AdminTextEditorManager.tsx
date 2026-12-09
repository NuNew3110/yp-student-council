"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

type OverrideRow = {
  id: string;
  pageKey?: string;
  originalText?: string;
  replacementText?: string;
  visible?: boolean;
};

const pages = [
  ["home", "หน้าแรก"],
  ["online-voting", "ระบบโหวตออนไลน์"],
  ["project-tracking", "ติดตามโครงการ"],
  ["organization", "โครงสร้างสภานักเรียน"],
  ["contact", "ติดต่อเรา"],
  ["calendar", "ปฏิทินกิจกรรม"],
  ["past-activities", "กิจกรรมที่ผ่านมา"],
  ["gallery", "คลังภาพ"],
  ["policies", "นโยบายและแผนงาน"],
  ["achievements", "ผลงานสภานักเรียน"],
  ["faq", "คำถามที่พบบ่อย"],
  ["activities", "กิจกรรม"],
  ["feedback", "เสนอความคิดเห็น"],
] as const;

const inputClass = "min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 text-sm outline-none focus:border-[#94007D]";
const labelClass = "grid gap-1.5 text-sm font-medium text-[#34283a]";

export default function AdminTextEditorManager() {
  const [rows, setRows] = useState<OverrideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pageKey, setPageKey] = useState<string>("home");
  const [originalText, setOriginalText] = useState("");
  const [replacementText, setReplacementText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterPage, setFilterPage] = useState("all");

  useEffect(() => {
    if (!db) {
      setError("ยังไม่ได้เชื่อมต่อ Firebase");
      setLoading(false);
      return;
    }
    const q = query(collection(db, "uiTextOverrides"), orderBy("createdAt", "desc"));
    return onSnapshot(q, (snapshot) => {
      setRows(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as OverrideRow)));
      setLoading(false);
      setError("");
    }, (reason) => {
      setError(reason.message);
      setLoading(false);
    });
  }, []);

  const visibleRows = useMemo(
    () => rows.filter((row) => filterPage === "all" || row.pageKey === filterPage),
    [rows, filterPage]
  );

  function resetForm() {
    setEditing(null);
    setOriginalText("");
    setReplacementText("");
    setPageKey("home");
  }

  function editRow(row: OverrideRow) {
    setEditing(row.id);
    setPageKey(row.pageKey || "home");
    setOriginalText(row.originalText || "");
    setReplacementText(row.replacementText || "");
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db) return;
    if (!originalText.trim() || !replacementText.trim()) {
      setError("กรุณากรอกข้อความเดิมและข้อความใหม่");
      return;
    }
    if (originalText.trim() === replacementText.trim()) {
      setError("ข้อความใหม่เหมือนข้อความเดิม");
      return;
    }
    const duplicate = rows.find((row) =>
      row.id !== editing &&
      row.pageKey === pageKey &&
      row.originalText?.trim() === originalText.trim()
    );
    if (duplicate) {
      setError("มีข้อความเดิมนี้ในหน้านี้แล้ว กรุณาแก้ไขรายการเดิม");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        pageKey,
        originalText: originalText.trim(),
        replacementText: replacementText.trim(),
        visible: true,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, "uiTextOverrides", editing), payload);
        setNotice("บันทึกการแก้ไขแล้ว หน้าเว็บไซต์จะแสดงข้อความใหม่");
      } else {
        await addDoc(collection(db, "uiTextOverrides"), { ...payload, createdAt: serverTimestamp() });
        setNotice("เพิ่มข้อความที่ต้องการแก้ไขแล้ว");
      }
      resetForm();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: OverrideRow) {
    if (!db || !window.confirm("ยืนยันลบการแทนที่ข้อความนี้หรือไม่? หน้าเว็บจะกลับไปใช้ข้อความต้นฉบับ")) return;
    try {
      await deleteDoc(doc(db, "uiTextOverrides", row.id));
      setNotice("ลบรายการแล้ว หน้าเว็บจะกลับไปแสดงข้อความเดิม");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ลบรายการไม่สำเร็จ");
    }
  }

  function pageLabel(key?: string) {
    return pages.find(([value]) => value === key)?.[1] || key || "ไม่ระบุหน้า";
  }

  return (
    <div className="grid gap-5">
      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5 md:p-6">
        <div className="mb-5">
          <p className="text-xs font-bold tracking-wide text-[#94007D]">WEBSITE CONTENT CONTROL</p>
          <h2 className="mt-1 text-xl font-bold text-[#211C8A]">แก้ไขข้อความหน้าเว็บไซต์</h2>
          <p className="mt-2 text-sm leading-6 text-[#817584]">
            ระบุข้อความเดิมที่ปรากฏบนหน้าเว็บ แล้วกำหนดข้อความใหม่ ระบบจะแทนที่ข้อความนั้นโดยคงรูปแบบและเลย์เอาต์เดิมไว้
          </p>
        </div>
        <form onSubmit={save} className="grid gap-4">
          <label className={labelClass}>
            หน้าที่ต้องการแก้ไข
            <select className={inputClass} value={pageKey} onChange={(event) => setPageKey(event.target.value)}>
              {pages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            ข้อความเดิมบนเว็บไซต์
            <textarea required rows={3} className={inputClass + " py-3"} value={originalText} onChange={(event) => setOriginalText(event.target.value)} placeholder="คัดลอกข้อความเดิมจากหน้าเว็บไซต์มาใส่ให้ตรงทุกตัวอักษร" />
          </label>
          <label className={labelClass}>
            ข้อความใหม่ที่ต้องการแสดง
            <textarea required rows={3} className={inputClass + " py-3"} value={replacementText} onChange={(event) => setReplacementText(event.target.value)} placeholder="พิมพ์ข้อความใหม่ที่ต้องการให้แสดงบนเว็บไซต์" />
          </label>
          <div className="rounded-xl bg-[#FFECF5] p-3 text-xs leading-5 text-[#713466]">
            หมายเหตุ: รุ่นแรกนี้รองรับข้อความที่แสดงเป็นเนื้อหาบนหน้าเว็บ (ไม่รวมข้อความในภาพ โลโก้ หรือข้อความที่ฝังอยู่ในรูปภาพ) หากข้อความเดิมซ้ำหลายตำแหน่งในหน้าเดียวกัน ระบบอาจแทนที่ทุกตำแหน่งที่ตรงกัน
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {editing && <button type="button" onClick={resetForm} className="rounded-xl border border-[#e7dce8] px-4 py-2.5 text-sm font-semibold text-[#655a6b]">ยกเลิกการแก้ไข</button>}
            <button disabled={saving} className="rounded-xl bg-[#94007D] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {saving ? "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "เพิ่มข้อความที่ต้องการแก้"}
            </button>
          </div>
        </form>
      </section>

      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-bold text-[#211C8A]">รายการข้อความที่กำหนดไว้</h3>
            <p className="mt-1 text-xs text-[#817584]">แก้ไขหรือลบรายการได้ภายหลัง</p>
          </div>
          <select aria-label="กรองตามหน้า" className={inputClass + " w-auto min-w-44"} value={filterPage} onChange={(event) => setFilterPage(event.target.value)}>
            <option value="all">ทุกหน้า</option>
            {pages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {loading ? <p className="py-8 text-center text-sm text-[#817584]">กำลังโหลดรายการ...</p> :
          visibleRows.length === 0 ? <p className="rounded-xl border border-dashed border-[#dfd0e1] p-8 text-center text-sm text-[#817584]">ยังไม่มีรายการข้อความที่แก้ไข</p> :
          <div className="grid gap-3">
            {visibleRows.map((row) => (
              <article key={row.id} className="rounded-xl border border-[#eee6ef] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#FFECF5] px-3 py-1 text-xs font-semibold text-[#94007D]">{pageLabel(row.pageKey)}</span>
                  <span className="text-xs text-[#817584]">{row.visible ? "กำลังใช้งาน" : "ซ่อนอยู่"}</span>
                </div>
                <p className="text-xs text-[#817584]">ข้อความเดิม</p>
                <p className="whitespace-pre-line text-sm text-[#5f5364]">{row.originalText}</p>
                <p className="mt-3 text-xs text-[#94007D]">ข้อความใหม่</p>
                <p className="whitespace-pre-line text-sm font-semibold text-[#211C8A]">{row.replacementText}</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button onClick={() => editRow(row)} className="rounded-lg border border-[#e7dce8] px-3 py-2 text-sm font-semibold text-[#211C8A]">แก้ไข</button>
                  <button onClick={() => remove(row)} className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">ลบ</button>
                </div>
              </article>
            ))}
          </div>}
      </section>
    </div>
  );
}
