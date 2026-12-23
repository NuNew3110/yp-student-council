"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db, firebaseFunctions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import { useAcademicYears } from "@/lib/useAcademicYears";
import { useActiveAcademicYear } from "@/lib/useActiveAcademicYear";
type Poll = {
  id: string;
  title: string;
  description?: string;
  options?: string[];
  counts?: Record<string, number>;
  voteCount?: number;
  startAt?: string;
  endAt?: string;
  startAtTs?: Timestamp;
  endAtTs?: Timestamp;
  academicYear?: string;
  status?: string;
};
const blank = {
  title: "",
  description: "",
  options: ["", "", ""],
  startAt: "",
  endAt: "",
  academicYear: "",
  status: "draft",
};
const input =
  "min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 text-sm outline-none focus:border-[#94007D]";
const label = "grid gap-1.5 text-sm font-medium text-[#34283a]";
function toPollTimestamp(value: string) {
  if (!value) return null;
  const raw = value.trim();
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)
    ? raw
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)
      ? raw + ":00+07:00"
      : raw;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : Timestamp.fromDate(date);
}
type CallableError = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  customData?: unknown;
  name?: unknown;
  stack?: unknown;
};
function callableErrorDetails(error: unknown) {
  const value = (
    error && typeof error === "object" ? error : {}
  ) as CallableError;
  return {
    code: typeof value.code === "string" ? value.code : "",
    message: typeof value.message === "string" ? value.message : "",
    details: value.details,
    customData: value.customData,
    name: value.name,
    stack: value.stack,
  };
}
function deleteErrorMessage(error: unknown) {
  const diagnostic = callableErrorDetails(error);
  if (diagnostic.code === "functions/not-found")
    return diagnostic.details &&
      typeof diagnostic.details === "object" &&
      "reason" in diagnostic.details &&
      diagnostic.details.reason === "poll-not-found"
      ? "ไม่พบหัวข้อโหวตนี้ หรือหัวข้อถูกลบไปแล้ว"
      : "ไม่พบบริการลบหัวข้อโหวตใน Firebase โปรดติดต่อผู้ดูแลระบบเพื่อปรับใช้ Cloud Function";
  switch (diagnostic.code) {
    case "functions/unauthenticated":
      return "กรุณาเข้าสู่ระบบผู้ดูแลระบบอีกครั้งก่อนลบหัวข้อโหวต";
    case "functions/permission-denied":
      return "คุณไม่มีสิทธิ์ลบหัวข้อโหวตนี้";
    case "functions/failed-precondition":
      return "กรุณาปิดรับโหวตก่อนลบหัวข้อนี้";
    case "functions/unavailable":
      return "ไม่สามารถเชื่อมต่อบริการลบข้อมูลได้ กรุณาลองใหม่อีกครั้ง";
    case "functions/deadline-exceeded":
      return "การลบใช้เวลานานเกินกำหนด กรุณาตรวจสอบรายการแล้วลองใหม่อีกครั้ง";
    default:
      return "ไม่สามารถลบหัวข้อโหวตได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง";
  }
}
export default function AdminVotingManager() {
  const academicYears = useAcademicYears();
  const activeAcademicYear = useActiveAcademicYear();
  const [items, setItems] = useState<Poll[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [query, setQuery] = useState(""),
    [year, setYear] = useState(""),
    [open, setOpen] = useState(false),
    [editing, setEditing] = useState<string | null>(null),
    [saving, setSaving] = useState(false),
    [form, setForm] = useState(blank);
  useEffect(() => {
    if (activeAcademicYear && academicYears.includes(activeAcademicYear))
      setYear(activeAcademicYear);
    else if (academicYears.length && !academicYears.includes(year))
      setYear(academicYears[0]);
  }, [academicYears, activeAcademicYear, year]);
  const yearOptions = academicYears;
  const formYearOptions = Array.from(
    new Set([form.academicYear, ...yearOptions].filter(Boolean)),
  );
  useEffect(() => {
    if (!db) {
      setError("ยังไม่ได้เชื่อมต่อ Firebase");
      setLoading(false);
      return;
    }
    return onSnapshot(
      collection(db, "polls"),
      (s) => {
        setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Poll));
        setLoading(false);
        setError("");
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      },
    );
  }, []);
  const filtered = useMemo(
    () =>
      items.filter(
        (x) =>
          (x.academicYear || "") === year &&
          (x.title || "").toLowerCase().includes(query.toLowerCase()),
      ),
    [items, year, query],
  );
  function create() {
    setEditing(null);
    setForm({ ...blank, academicYear: year });
    setOpen(true);
    setError("");
    setNotice("");
  }
  function edit(x: Poll) {
    setEditing(x.id);
    setForm({
      title: x.title || "",
      description: x.description || "",
      options: x.options?.length ? x.options : ["", "", ""],
      startAt: x.startAt || "",
      endAt: x.endAt || "",
      academicYear:
        x.academicYear || activeAcademicYear || academicYears[0] || "",
      status: x.status || "draft",
    });
    setOpen(true);
    setError("");
    setNotice("");
  }
  async function migrateLegacyPollTimes() {
    if (!db) return;
    const targets = items.filter(
      (x) => (x.startAt && !x.startAtTs) || (x.endAt && !x.endAtTs),
    );
    if (!targets.length) {
      setNotice("ข้อมูลเวลาโพลครบถ้วนแล้ว");
      return;
    }
    if (
      !window.confirm(
        "ซ่อมข้อมูลเวลาให้โพลเก่า " +
          targets.length +
          " รายการหรือไม่? ระบบจะเพิ่มเฉพาะ Firestore Timestamp ที่ขาด โดยไม่แก้ไขคะแนน ตัวเลือก หรือประวัติผู้ลงคะแนน",
      )
    )
      return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const batch = writeBatch(db);
      let changed = 0;
      for (const poll of targets) {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (poll.startAt && !poll.startAtTs) {
          const value = toPollTimestamp(poll.startAt);
          if (value) patch.startAtTs = value;
        }
        if (poll.endAt && !poll.endAtTs) {
          const value = toPollTimestamp(poll.endAt);
          if (value) patch.endAtTs = value;
        }
        if ("startAtTs" in patch || "endAtTs" in patch) {
          batch.update(doc(db, "polls", poll.id), patch);
          changed++;
        }
      }
      if (changed) await batch.commit();
      setNotice(
        "ซ่อมข้อมูลเวลาโพลแล้ว " + changed + " รายการ โดยคงคะแนนและประวัติเดิมไว้",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "ซ่อมข้อมูลเวลาโพลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db) return;
    if (!form.academicYear) {
      setError("กรุณาเลือกปีการศึกษา");
      return;
    }
    const options = form.options.map((x) => x.trim()).filter(Boolean);
    if (options.length < 3) {
      setError("ต้องมีตัวเลือกอย่างน้อย 3 ตัวเลือก");
      return;
    }
    if (
      new Set(options.map((x) => x.toLocaleLowerCase())).size !== options.length
    ) {
      setError("ตัวเลือกต้องไม่ซ้ำกัน");
      return;
    }
    const current = items.find((item) => item.id === editing);
    const currentVotes =
      Number(current?.voteCount) ||
      Object.values(current?.counts || {}).reduce(
        (sum, value) => sum + (Number(value) || 0),
        0,
      );
    if (
      current &&
      currentVotes > 0 &&
      JSON.stringify(options) !== JSON.stringify(current.options || [])
    ) {
      setError("หัวข้อนี้มีคะแนนแล้ว จึงไม่สามารถเปลี่ยนตัวเลือกได้ เพื่อรักษาประวัติผลคะแนน");
      return;
    }
    if (
      form.startAt &&
      form.endAt &&
      new Date(form.endAt) <= new Date(form.startAt)
    ) {
      setError("เวลาปิดรับคะแนนต้องอยู่หลังเวลาเริ่มต้น");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const startAtTs = toPollTimestamp(form.startAt);
      const endAtTs = toPollTimestamp(form.endAt);
      if (form.startAt && !startAtTs) {
        setError("วันเวลาเริ่มรับคะแนนไม่ถูกต้อง");
        return;
      }
      if (form.endAt && !endAtTs) {
        setError("วันเวลาปิดรับคะแนนไม่ถูกต้อง");
        return;
      }
      const payload = {
        ...form,
        options,
        startAtTs,
        endAtTs,
        counts: editing ? undefined : {},
        visible: form.status === "open",
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        const { counts, ...update } = payload;
        void counts;
        await updateDoc(doc(db, "polls", editing), update);
      } else
        await addDoc(collection(db, "polls"), {
          ...payload,
          counts: {},
          createdAt: serverTimestamp(),
        });
      setNotice(editing ? "แก้ไขหัวข้อโหวตแล้ว" : "สร้างหัวข้อโหวตแล้ว");
      setOpen(false);
      setEditing(null);
      setForm(blank);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกโพลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }
  async function setStatus(x: Poll, status: "open" | "closed" | "draft") {
    if (!db) return;
    if (x.status === "deleting") {
      setError("หัวข้อนี้กำลังลบข้อมูลอยู่ กรุณารอหรือใช้ปุ่มลบเพื่อลองใหม่");
      return;
    }
    try {
      await updateDoc(doc(db, "polls", x.id), {
        status,
        visible: status === "open",
        updatedAt: serverTimestamp(),
      });
      setNotice(
        status === "open"
          ? "เปิดรับโหวตแล้ว"
          : status === "closed"
            ? "ปิดรับโหวตแล้ว"
            : "เปลี่ยนเป็นฉบับร่างแล้ว",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "เปลี่ยนสถานะไม่สำเร็จ");
    }
  }
  async function remove(x: Poll) {
    if (!db || !firebaseFunctions) {
      setError("ยังไม่สามารถเชื่อมต่อบริการลบหัวข้อโหวตได้");
      return;
    }
    if (x.status === "open") {
      setError("กรุณาปิดรับโหวตก่อนลบหัวข้อนี้");
      return;
    }
    const confirmed = window.confirm(
      "ยืนยันลบหัวข้อโหวต “" +
        x.title +
        "” หรือไม่?\\n\\nระบบจะลบหัวข้อนี้ คะแนนรวม และประวัติการใช้สิทธิ์ของผู้ลงคะแนนทั้งหมดอย่างถาวร ไม่สามารถกู้คืนได้",
    );
    if (!confirmed) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const deleteClosedPoll = httpsCallable<
        { pollId: string },
        { ok: boolean; deletedVoters: number; deletedEligibleVoters: number }
      >(firebaseFunctions, "deletePoll");
      const result = await deleteClosedPoll({ pollId: x.id });
      if (!result.data.ok) throw new Error("delete-not-confirmed");
      setItems((current) => current.filter((item) => item.id !== x.id));
      setNotice(
        "ลบหัวข้อโหวตแล้ว พร้อมลบประวัติการใช้สิทธิ์ " +
          result.data.deletedVoters +
          " รายการ และรายชื่อผู้มีสิทธิ์ " +
          result.data.deletedEligibleVoters +
          " รายการ",
      );
    } catch (e) {
      console.error("Poll deletion failed", {
        pollId: x.id,
        ...callableErrorDetails(e),
      });
      setError(deleteErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="grid gap-4">
      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#211C8A]">จัดการระบบโหวตออนไลน์</h2>
            <p className="mt-1 text-xs text-[#817584]">
              สร้างหัวข้อ กำหนดตัวเลือกและช่วงเวลา เปิด–ปิดรับคะแนน
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={migrateLegacyPollTimes}
              disabled={saving || loading}
              className="min-h-10 rounded-xl border border-[#e7dce8] px-3 text-xs font-semibold text-[#211C8A] disabled:opacity-50"
            >
              ซ่อมข้อมูลเวลาโพลเก่า
            </button>
            <button
              onClick={create}
              className="min-h-10 rounded-xl bg-[#94007D] px-4 text-sm font-semibold text-white"
            >
              + สร้างหัวข้อโหวต
            </button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_180px]">
          <input
            className={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาหัวข้อโหวต..."
          />
          <select
            className={input}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            disabled={!yearOptions.length}
          >
            <option value="">
              {yearOptions.length ? "เลือกปีการศึกษา" : "ยังไม่มีปีการศึกษาที่ตั้งค่าไว้"}
            </option>
            {yearOptions.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </div>
      </section>
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {loading ? (
        <p className="rounded-xl bg-white p-8 text-center text-sm text-[#817584]">
          กำลังโหลดหัวข้อโหวต...
        </p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#dfd0e1] bg-white p-8 text-center text-sm text-[#817584]">
          ยังไม่มีหัวข้อโหวตในปีการศึกษานี้
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((x) => {
            const counts = x.counts || {};
            const total =
              Number(x.voteCount) ||
              Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
            return (
              <article
                key={x.id}
                className="rounded-2xl border border-[#eee6ef] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span
                      className={
                        "rounded-full px-3 py-1 text-xs font-semibold " +
                        (x.status === "open"
                          ? "bg-emerald-50 text-emerald-700"
                          : x.status === "closed"
                            ? "bg-slate-100 text-slate-600"
                            : x.status === "deleting"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700")
                      }
                    >
                      {x.status === "open"
                        ? "กำลังเปิดรับโหวต"
                        : x.status === "closed"
                          ? "ปิดแล้ว"
                          : x.status === "deleting"
                            ? "กำลังลบ"
                            : "ฉบับร่าง"}
                    </span>
                    <h3 className="mt-3 font-bold text-[#211C8A]">{x.title}</h3>
                    <p className="mt-1 text-xs text-[#817584]">
                      ปีการศึกษา {x.academicYear || "ไม่ระบุ"} ·{" "}
                      {x.startAt || "ไม่กำหนดเวลาเริ่ม"} ถึง{" "}
                      {x.endAt || "ไม่กำหนดเวลาปิด"}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#94007D]">
                      {total.toLocaleString("th-TH")}
                    </div>
                    <div className="text-xs text-[#817584]">ผู้ใช้สิทธิ์</div>
                  </div>
                </div>
                {x.description && (
                  <p className="mt-3 text-sm text-[#756879]">{x.description}</p>
                )}
                <div className="mt-4 grid gap-2">
                  {(x.options || []).map((option, i) => {
                    const n = Number(counts[String(i)] ?? counts[option] ?? 0);
                    return (
                      <div key={i} className="rounded-xl bg-[#faf6fb] p-3">
                        <div className="flex justify-between gap-3 text-sm">
                          <span>
                            {i + 1}. {option}
                          </span>
                          <strong>{n.toLocaleString("th-TH")} คะแนน</strong>
                        </div>
                        <div className="mt-2 h-1.5 rounded-full bg-[#eee6ef]">
                          <div
                            className="h-1.5 rounded-full bg-[#94007D]"
                            style={{
                              width:
                                (total ? Math.min(100, (n / total) * 100) : 0) +
                                "%",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    onClick={() => edit(x)}
                    className="rounded-lg border border-[#e7dce8] px-3 py-2 text-sm font-semibold text-[#211C8A]"
                  >
                    แก้ไข
                  </button>
                  {x.status === "open" ? (
                    <button
                      onClick={() => setStatus(x, "closed")}
                      className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800"
                    >
                      ปิดรับโหวต
                    </button>
                  ) : x.status === "deleting" ? (
                    <span className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                      กำลังลบ
                    </span>
                  ) : (
                    <button
                      onClick={() => setStatus(x, "open")}
                      className="rounded-lg bg-[#94007D] px-3 py-2 text-sm font-semibold text-white"
                    >
                      เปิดรับโหวต
                    </button>
                  )}
                  <button
                    onClick={() => remove(x)}
                    className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
                  >
                    ลบ
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1c1022]/45 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={save}
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#94007D]">
                  Y.P. ADMIN / VOTING
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#211C8A]">
                  {editing ? "แก้ไขหัวข้อโหวต" : "สร้างหัวข้อโหวตใหม่"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-9 place-items-center rounded-full bg-[#f6f0f7]"
              >
                ×
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label + " sm:col-span-2"}>
                หัวข้อโหวต *
                <input
                  required
                  className={input}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label className={label + " sm:col-span-2"}>
                คำอธิบาย
                <textarea
                  rows={3}
                  className={input + " py-3"}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </label>
              <label className={label}>
                เริ่มรับคะแนน
                <input
                  type="datetime-local"
                  className={input}
                  value={form.startAt}
                  onChange={(e) =>
                    setForm({ ...form, startAt: e.target.value })
                  }
                />
              </label>
              <label className={label}>
                ปิดรับคะแนน
                <input
                  type="datetime-local"
                  className={input}
                  value={form.endAt}
                  onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                />
              </label>
              <label className={label}>
                ปีการศึกษา
                <select
                  required
                  className={input}
                  value={form.academicYear}
                  onChange={(e) =>
                    setForm({ ...form, academicYear: e.target.value })
                  }
                >
                  <option value="">เลือกปีการศึกษา</option>
                  {formYearOptions.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </label>
              <label className={label}>
                สถานะ
                <select
                  className={input}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="draft">ฉบับร่าง</option>
                  <option value="open">เปิดรับโหวต</option>
                </select>
              </label>
              <div className="sm:col-span-2">
                <div className="mb-2 text-sm font-semibold">
                  ตัวเลือกการโหวต *
                </div>
                {form.options.map((v, i) => (
                  <div key={i} className="mb-2 flex gap-2">
                    <input
                      className={input}
                      value={v}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          options: form.options.map((o, j) =>
                            i === j ? e.target.value : o,
                          ),
                        })
                      }
                      placeholder={"ตัวเลือกที่ " + (i + 1)}
                    />
                    {form.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            options: form.options.filter((_, j) => j !== i),
                          })
                        }
                        className="rounded-lg bg-red-50 px-3 text-red-700"
                      >
                        ลบ
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, options: [...form.options, ""] })
                  }
                  className="text-sm font-semibold text-[#94007D]"
                >
                  + เพิ่มตัวเลือก
                </button>
              </div>
            </div>
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              การลงคะแนนจริงต้องผ่าน Cloud Function ที่ตรวจสอบสิทธิ์และป้องกันการโหวตซ้ำ
              หน้านี้จัดการเฉพาะหัวข้อและสถานะ ไม่เขียนคะแนนจากเบราว์เซอร์
            </p>
            <div className="mt-5 flex justify-end gap-2 border-t border-[#eee6ef] pt-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-[#e7dce8] px-4 py-2 text-sm"
              >
                ยกเลิก
              </button>
              <button
                disabled={saving}
                className="rounded-xl bg-[#94007D] px-5 py-2 text-sm font-semibold text-white"
              >
                {saving ? "กำลังบันทึก..." : "บันทึกหัวข้อโหวต"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
