"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addDoc, collection, doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

type Candidate = {
  date: string; title: string; category: "observance";
  sourceName: string; sourceUrl: string; verificationNote: string; origin?: "source" | "manual";
};
type Holiday = Candidate & { id: string; status: "pending" | "approved" | "rejected"; visible?: boolean; createdAt?: unknown; origin?: "source" | "manual"; adminOverride?: boolean; sourceSyncedAt?: unknown };
type SyncResult = { generatedAt: string; candidates: Candidate[]; sourceChecks: {name:string;url:string;reachable:boolean;status:number|null}[]; notice: string };

export default function AdminHolidayManager() {
  const [rows, setRows] = useState<Holiday[]>([]);
  const [suggestions, setSuggestions] = useState<Candidate[]>([]);
  const [checks, setChecks] = useState<SyncResult["sourceChecks"]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState("");

  useEffect(() => {
    if (!db) { setError("ยังไม่ได้เชื่อมต่อ Firebase"); setLoading(false); return; }
    return onSnapshot(collection(db, "calendarHolidays"), snapshot => {
      setRows(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Holiday))
        .sort((a,b) => a.date.localeCompare(b.date)));
      setLoading(false); setError("");
    }, e => { setError(e.message); setLoading(false); });
  }, []);

  const syncSources = useCallback(async () => {
    setSyncing(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/calendar/holidays/suggestions", { cache: "no-store" });
      if (!response.ok) throw new Error("ตรวจสอบแหล่งข้อมูลไม่สำเร็จ (" + response.status + ")");
      const result = await response.json() as SyncResult;
      setSuggestions(result.candidates || []);
      setChecks(result.sourceChecks || []);
      setNotice("ตรวจแหล่งข้อมูลแล้ว " + (result.sourceChecks || []).filter(x => x.reachable).length + "/" + (result.sourceChecks || []).length + " แหล่ง · " + (result.candidates || []).length + " ข้อเสนอ");
    } catch (e) { setError(e instanceof Error ? e.message : "ตรวจสอบแหล่งข้อมูลไม่สำเร็จ"); }
    finally { setSyncing(false); }
  }, []);

  useEffect(() => { void syncSources(); }, [syncSources]);

  async function addSuggestion(item: Candidate) {
    if (!db) return;
    setSaving(item.date + item.title); setError("");
    try {
      const exists = rows.some(row => row.date === item.date && row.title === item.title);
      if (exists) { setNotice("รายการนี้มีอยู่ในระบบแล้ว"); return; }
      await addDoc(collection(db, "calendarHolidays"), {
        ...item, status: "pending", visible: false, origin: "manual",
        sourceCheckedAt: serverTimestamp(), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      setNotice("เพิ่มข้อเสนอเข้ารอการตรวจทานแล้ว");
    } catch (e) { setError(e instanceof Error ? e.message : "บันทึกข้อเสนอไม่สำเร็จ"); }
    finally { setSaving(""); }
  }

  async function changeStatus(item: Holiday, status: Holiday["status"]) {
    if (!db) return;
    setSaving(item.id); setError("");
    try {
      await updateDoc(doc(db, "calendarHolidays", item.id), {
        status, visible: status === "approved", adminOverride: true, adminUpdatedAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      setNotice(status === "approved" ? "อนุมัติและเผยแพร่ลงปฏิทินแล้ว" : status === "rejected" ? "ทำเครื่องหมายไม่ใช้รายการนี้แล้ว" : "ยกเลิกการเผยแพร่แล้ว");
    } catch (e) { setError(e instanceof Error ? e.message : "อัปเดตสถานะไม่สำเร็จ"); }
    finally { setSaving(""); }
  }

  const pending = useMemo(() => rows.filter(x => x.status === "pending"), [rows]);
  const approved = useMemo(() => rows.filter(x => x.status === "approved"), [rows]);

  return <div className="grid gap-5">
    <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-bold text-[#211C8A]">ตรวจทานวันสำคัญอัตโนมัติ</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-[#817584]">ระบบดึงข้อเสนอวันสำคัญประจำปีและตรวจว่าแหล่งข้อมูลหลักยังเข้าถึงได้ จากนั้นให้ผู้ดูแลตรวจสอบก่อนเผยแพร่ ไม่มีการประกาศวันหยุดราชการจากการคาดเดา</p></div>
        <button onClick={syncSources} disabled={syncing} className="min-h-10 rounded-xl bg-[#94007D] px-4 text-sm font-semibold text-white disabled:opacity-60">{syncing ? "กำลังตรวจสอบ..." : "↻ ตรวจสอบแหล่งข้อมูล"}</button>
      </div>
      {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {checks.length > 0 && <div className="mt-4 grid gap-2 sm:grid-cols-2">{checks.map(source => <div key={source.url} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf7fc] p-3 text-xs"><a className="font-semibold text-[#211C8A] underline" href={source.url} target="_blank" rel="noreferrer">{source.name}</a><span className={source.reachable ? "text-emerald-700" : "text-amber-700"}>{source.reachable ? "เข้าถึงได้" : "ตรวจไม่สำเร็จ"}</span></div>)}</div>}
      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">ข้อจำกัดการตรวจอัตโนมัติ: การเข้าถึงเว็บไซต์ได้ไม่ได้แปลว่าได้ยืนยันเนื้อหาประกาศแล้ว วันหยุดราชการต้องอ้างประกาศคณะรัฐมนตรีหรือราชกิจจานุเบกษา ส่วน ธปท. และ SET เป็นข้อมูลวันหยุดสถาบันการเงิน/ตลาดหลักทรัพย์ ไม่ใช่วันหยุดราชการทั้งหมด</p>
    </section>

    {suggestions.length > 0 && <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
      <div className="mb-3"><h3 className="font-bold text-[#211C8A]">ข้อเสนอจากรอบตรวจล่าสุด</h3><p className="mt-1 text-xs text-[#817584]">เลือกเพิ่มเฉพาะรายการที่ต้องการนำไปตรวจทานในระบบ</p></div>
      <div className="grid gap-2 md:grid-cols-2">{suggestions.map(item => {
        const exists = rows.some(row => row.date === item.date && row.title === item.title);
        return <article key={item.date + item.title} className="rounded-xl border border-[#eee6ef] p-3">
          <div className="text-xs text-[#817584]">{item.date}{item.origin === "source" ? " · ซิงก์อัตโนมัติ" : " · เพิ่มเอง"}</div><h4 className="mt-1 font-semibold text-[#211C8A]">{item.title}</h4>
          <p className="mt-1 text-xs leading-5 text-[#756879]">{item.verificationNote}</p>
          <a className="mt-2 inline-block text-xs text-[#94007D] underline" href={item.sourceUrl} target="_blank" rel="noreferrer">แหล่งข้อมูล: {item.sourceName}</a>
          <button disabled={exists || saving === item.date + item.title} onClick={() => addSuggestion(item)} className="mt-3 min-h-9 w-full rounded-lg border border-[#e7dce8] px-3 text-xs font-semibold text-[#211C8A] disabled:opacity-50">{exists ? "มีรายการแล้ว" : saving === item.date + item.title ? "กำลังเพิ่ม..." : "เพิ่มเข้ารอตรวจทาน"}</button>
        </article>;
      })}</div>
    </section>}

    <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
      <div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold text-[#211C8A]">รายการรอตรวจทาน</h3><p className="mt-1 text-xs text-[#817584]">{pending.length} รายการ</p></div></div>
      {loading ? <p className="text-sm text-[#817584]">กำลังโหลด...</p> : pending.length === 0 ? <p className="rounded-xl bg-[#faf7fc] p-5 text-center text-sm text-[#817584]">ไม่มีรายการรอตรวจทาน</p> : <div className="grid gap-3">{pending.map(item => <article key={item.id} className="rounded-xl border border-[#eee6ef] p-4"><div className="text-xs text-[#817584]">{item.date}</div><h4 className="mt-1 font-semibold text-[#211C8A]">{item.title}</h4><p className="mt-1 text-xs text-[#756879]">{item.verificationNote}</p><a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-[#94007D] underline">{item.sourceName}</a><div className="mt-3 flex gap-2"><button disabled={!!saving} onClick={() => changeStatus(item,"approved")} className="rounded-lg bg-[#94007D] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">อนุมัติและเผยแพร่</button><button disabled={!!saving} onClick={() => changeStatus(item,"rejected")} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">ไม่ใช้รายการนี้</button></div></article>)}</div>}
    </section>

    <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
      <h3 className="mb-3 font-bold text-[#211C8A]">เผยแพร่แล้ว ({approved.length})</h3>
      {approved.length === 0 ? <p className="text-sm text-[#817584]">ยังไม่มีวันสำคัญที่อนุมัติ</p> : <div className="grid gap-2 md:grid-cols-2">{approved.map(item => <article key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#faf7fc] p-3"><div><div className="text-xs text-[#817584]">{item.date}{item.origin === "source" ? " · ซิงก์อัตโนมัติ" : " · เพิ่มเอง"}</div><div className="text-sm font-semibold text-[#211C8A]">{item.title}</div></div><button disabled={!!saving} onClick={() => changeStatus(item,"pending")} className="shrink-0 rounded-lg border border-[#e7dce8] px-3 py-2 text-xs font-semibold text-[#6c6070]">ถอดออก</button></article>)}</div>}
    </section>
  </div>;
}
