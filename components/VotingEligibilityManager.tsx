"use client";

import { useState } from "react";
import { collection, deleteDoc, doc, getDocs, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";

type Entry = { id: string; email: string; active: boolean };
const SCHOOL_EMAIL = /^[^@/\s]+@yantakao\.ac\.th$/i;

export default function VotingEligibilityManager({ pollId }: { pollId: string }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    if (!db) {
      setError("ยังไม่ได้เชื่อมต่อ Firebase");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const snapshot = await getDocs(collection(db, "polls", pollId, "eligibleVoters"));
      setEntries(snapshot.docs.map((item) => ({
        id: item.id,
        email: String(item.data().email || ""),
        active: item.data().active === true,
      })).filter((item) => item.email).sort((a, b) => a.email.localeCompare(b.email)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "โหลดรายชื่อผู้มีสิทธิ์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    setNotice("");
    if (next) await refresh();
  }

  async function addEntries() {
    if (!db) return;
    const candidates = input.split(/[\s,;]+/).map((value) => value.trim().toLowerCase()).filter(Boolean);
    const invalid = candidates.filter((email) => !SCHOOL_EMAIL.test(email));
    if (invalid.length) {
      setError("อีเมลต้องเป็นบัญชีโรงเรียนรูปแบบ @yantakao.ac.th เท่านั้น: " + invalid.slice(0, 3).join(", "));
      return;
    }
    const unique = Array.from(new Set(candidates));
    if (!unique.length) {
      setError("กรุณาวางอีเมลผู้มีสิทธิ์อย่างน้อย 1 รายการ");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      for (let offset = 0; offset < unique.length; offset += 450) {
        const batch = writeBatch(db);
        for (const email of unique.slice(offset, offset + 450)) {
          batch.set(doc(db, "polls", pollId, "eligibleVoters", email), {
            email,
            active: true,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      setInput("");
      setNotice("บันทึกรายชื่อผู้มีสิทธิ์ " + unique.length + " รายการแล้ว");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "บันทึกรายชื่อผู้มีสิทธิ์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function removeEntry(entry: Entry) {
    if (!db || !window.confirm("ยืนยันถอนสิทธิ์ " + entry.email + " ในหัวข้อนี้หรือไม่?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await deleteDoc(doc(db, "polls", pollId, "eligibleVoters", entry.id));
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setNotice("ถอนสิทธิ์ผู้ใช้แล้ว");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ถอนสิทธิ์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  const activeCount = entries.filter((entry) => entry.active).length;
  return (
    <section className="mt-4 rounded-xl border border-[#eee6ef] bg-[#fdfafd] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[#211C8A]">รายชื่อผู้มีสิทธิ์</h4>
          <p className="mt-0.5 text-xs text-[#817584]">กำหนดสิทธิ์เป็นรายหัวข้อ · รายชื่อเห็นได้เฉพาะผู้ดูแลระบบ · {activeCount} ราย</p>
        </div>
        <button type="button" onClick={toggle} className="min-h-9 rounded-lg border border-[#e7dce8] px-3 text-xs font-semibold text-[#211C8A]">
          {open ? "ซ่อนรายชื่อ" : "จัดการรายชื่อ"}
        </button>
      </div>
      {open && <div className="mt-3 grid gap-3">
        <label className="grid gap-1 text-xs font-medium text-[#34283a]">
          เพิ่มอีเมลโรงเรียน (วางได้หลายรายการ คั่นด้วยช่องว่าง จุลภาค หรือขึ้นบรรทัดใหม่)
          <textarea rows={3} className="w-full rounded-lg border border-[#e7dce8] bg-white p-3 text-sm outline-none focus:border-[#94007D]" value={input} onChange={(event) => setInput(event.target.value)} placeholder="student@yantakao.ac.th" />
        </label>
        <div className="flex justify-end">
          <button type="button" disabled={busy || !input.trim()} onClick={addEntries} className="min-h-9 rounded-lg bg-[#94007D] px-3 text-xs font-semibold text-white disabled:opacity-50">
            {busy ? "กำลังบันทึก…" : "เพิ่มรายชื่อ"}
          </button>
        </div>
        {notice && <p role="status" className="text-xs text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        {busy && !entries.length ? <p className="text-xs text-[#817584]">กำลังโหลดรายชื่อ…</p> : entries.length === 0 ? <p className="text-xs text-[#817584]">ยังไม่มีผู้มีสิทธิ์ในหัวข้อนี้; จะยังลงคะแนนไม่ได้จนกว่าจะเพิ่มรายชื่อ</p> :
          <ul className="max-h-48 divide-y divide-[#eee6ef] overflow-auto rounded-lg border border-[#eee6ef] bg-white">
            {entries.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
              <span className={entry.active ? "text-[#34283a]" : "text-[#817584] line-through"}>{entry.email}</span>
              {entry.active && <button type="button" disabled={busy} onClick={() => removeEntry(entry)} className="rounded-md bg-red-50 px-2 py-1 font-semibold text-red-700 disabled:opacity-50">ถอนสิทธิ์</button>}
            </li>)}
          </ul>}
      </div>}
    </section>
  );
}
