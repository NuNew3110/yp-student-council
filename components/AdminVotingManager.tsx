"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
import { httpsCallable } from "firebase/functions";
import { db, firebaseFunctions } from "@/lib/firebase";
import { useAcademicYears } from "@/lib/useAcademicYears";
import { useActiveAcademicYear } from "@/lib/useActiveAcademicYear";

type PollStatus = "draft" | "open" | "closed" | "deleting";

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
  status?: PollStatus | string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
};

type PollForm = {
  title: string;
  description: string;
  options: string[];
  startAt: string;
  endAt: string;
  academicYear: string;
  status: "draft" | "open" | "closed";
};

const blankForm: PollForm = {
  title: "",
  description: "",
  options: ["", "", ""],
  startAt: "",
  endAt: "",
  academicYear: "",
  status: "draft",
};

const inputClass =
  "min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 text-sm outline-none focus:border-[#94007D] focus:ring-2 focus:ring-[#94007D]/10";
const labelClass = "grid gap-1.5 text-sm font-medium text-[#34283a]";

function toPollTimestamp(value: string) {
  if (!value) return null;
  const raw = value.trim();
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)
    ? raw
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)
      ? `${raw}:00+07:00`
      : raw;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : Timestamp.fromDate(date);
}

function getTimeMillis(value: Poll["updatedAt"]) {
  if (!value) return 0;
  if (typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") {
    return value.toMillis();
  }
  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function formatPollError(cause: unknown, fallback: string) {
  const code = (cause as { code?: string })?.code || "";
  if (code.includes("unauthenticated")) return "กรุณาเข้าสู่ระบบผู้ดูแลใหม่อีกครั้ง";
  if (code.includes("permission-denied")) return "บัญชีนี้ไม่มีสิทธิ์ดำเนินการในระบบโหวต";
  if (code.includes("failed-precondition")) {
    return cause instanceof Error && cause.message
      ? cause.message
      : "กรุณาปิดรับโหวตก่อนลบหัวข้อนี้";
  }
  if (code.includes("not-found")) {
    return "ไม่พบฟังก์ชันหรือหัวข้อโหวตที่ต้องการ กรุณาตรวจสอบการติดตั้ง Cloud Functions (deletePoll)";
  }
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function getStatusBadge(status?: string) {
  if (status === "open") {
    return { label: "กำลังเปิดรับโหวต", className: "bg-emerald-50 text-emerald-700" };
  }
  if (status === "closed") {
    return { label: "ปิดแล้ว", className: "bg-slate-100 text-slate-600" };
  }
  if (status === "deleting") {
    return { label: "กำลังลบข้อมูล", className: "bg-red-50 text-red-700" };
  }
  return { label: "ฉบับร่าง", className: "bg-amber-50 text-amber-700" };
}

function getPollTotalVotes(poll: Poll) {
  const counts = poll.counts || {};
  return Number(poll.voteCount) || Object.values(counts).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

export default function AdminVotingManager() {
  const academicYears = useAcademicYears();
  const activeAcademicYear = useActiveAcademicYear();
  const [items, setItems] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [yearInitialized, setYearInitialized] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyPollId, setBusyPollId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Poll | null>(null);
  const [form, setForm] = useState<PollForm>(blankForm);
  const inFlightRef = useRef(false);

  // Initialize the academic year filter only once so user selections are never overwritten.
  useEffect(() => {
    if (yearInitialized) return;
    if (activeAcademicYear) {
      setYear(activeAcademicYear);
      setYearInitialized(true);
    } else if (academicYears.length > 0) {
      setYear(academicYears[0]);
      setYearInitialized(true);
    }
  }, [academicYears, activeAcademicYear, yearInitialized]);

  const yearOptions = useMemo(() => {
    const merged = new Set([
      ...academicYears,
      ...(activeAcademicYear ? [activeAcademicYear] : []),
      ...items.map((item) => item.academicYear || "").filter(Boolean),
    ]);
    return Array.from(merged).sort((a, b) => Number(b) - Number(a));
  }, [academicYears, activeAcademicYear, items]);

  const formYearOptions = useMemo(
    () => Array.from(new Set([form.academicYear, ...yearOptions].filter(Boolean))).sort((a, b) => Number(b) - Number(a)),
    [form.academicYear, yearOptions],
  );

  useEffect(() => {
    if (!db) {
      setError("ยังไม่ได้เชื่อมต่อ Firebase");
      setLoading(false);
      return;
    }
    return onSnapshot(
      collection(db, "polls"),
      (snapshot) => {
        const rows = snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }) as Poll)
          .sort((a, b) => {
            const bTime = getTimeMillis(b.createdAt) || getTimeMillis(b.updatedAt);
            const aTime = getTimeMillis(a.createdAt) || getTimeMillis(a.updatedAt);
            return bTime - aTime;
          });
        setItems(rows);
        setLoading(false);
        setError("");
      },
      (snapshotError) => {
        setError(snapshotError.message);
        setLoading(false);
      },
    );
  }, []);

  const legacyTimeCount = useMemo(
    () => items.filter((item) => (item.startAt && !item.startAtTs) || (item.endAt && !item.endAtTs)).length,
    [items],
  );

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("th-TH");
    return items.filter((item) => {
      const matchesYear = !year || year === "all" || (item.academicYear || "") === year;
      const matchesQuery =
        !normalizedQuery ||
        (item.title || "").toLocaleLowerCase("th-TH").includes(normalizedQuery) ||
        (item.description || "").toLocaleLowerCase("th-TH").includes(normalizedQuery);
      return matchesYear && matchesQuery;
    });
  }, [items, year, query]);

  const editingPoll = useMemo(() => items.find((item) => item.id === editing) || null, [items, editing]);
  const editingHasVotes = editingPoll ? getPollTotalVotes(editingPoll) > 0 : false;

  function openCreate() {
    const defaultYear = year && year !== "all" ? year : activeAcademicYear || yearOptions[0] || "";
    setEditing(null);
    setForm({ ...blankForm, academicYear: defaultYear });
    setOpen(true);
    setError("");
    setNotice("");
  }

  function openEdit(poll: Poll) {
    setEditing(poll.id);
    setForm({
      title: poll.title || "",
      description: poll.description || "",
      options: poll.options?.length ? [...poll.options] : ["", "", ""],
      startAt: poll.startAt || "",
      endAt: poll.endAt || "",
      academicYear: poll.academicYear || activeAcademicYear || yearOptions[0] || "",
      status: poll.status === "open" ? "open" : poll.status === "closed" ? "closed" : "draft",
    });
    setOpen(true);
    setError("");
    setNotice("");
  }

  async function migrateLegacyPollTimes() {
    if (!db || inFlightRef.current) return;
    const targets = items.filter((item) => (item.startAt && !item.startAtTs) || (item.endAt && !item.endAtTs));
    if (!targets.length) {
      setNotice("ข้อมูลเวลาหัวข้อโหวตครบถ้วนแล้ว");
      return;
    }
    inFlightRef.current = true;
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
          changed += 1;
        }
      }
      if (changed) await batch.commit();
      setNotice(`อัปเดตข้อมูลเวลาเรียบร้อยแล้ว ${changed} รายการ`);
    } catch (cause) {
      setError(formatPollError(cause, "อัปเดตข้อมูลเวลาไม่สำเร็จ"));
    } finally {
      inFlightRef.current = false;
      setSaving(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || inFlightRef.current) return;

    const title = form.title.trim();
    if (!title) {
      setError("กรุณาระบุชื่อหัวข้อโหวต");
      return;
    }
    if (!form.academicYear) {
      setError("กรุณาเลือกปีการศึกษา");
      return;
    }
    const options = form.options.map((value) => value.trim()).filter(Boolean);
    if (options.length < 3) {
      setError("ต้องมีตัวเลือกอย่างน้อย 3 ตัวเลือก");
      return;
    }
    if (new Set(options.map((value) => value.toLocaleLowerCase("th-TH"))).size !== options.length) {
      setError("ตัวเลือกต้องไม่ซ้ำกัน");
      return;
    }
    if (editingPoll && editingHasVotes && JSON.stringify(options) !== JSON.stringify(editingPoll.options || [])) {
      setError("หัวข้อนี้มีคะแนนแล้ว จึงไม่สามารถเปลี่ยนตัวเลือกได้ เพื่อรักษาประวัติผลคะแนน");
      return;
    }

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
    if (startAtTs && endAtTs && endAtTs.toMillis() <= startAtTs.toMillis()) {
      setError("เวลาปิดรับคะแนนต้องอยู่หลังเวลาเริ่มต้น");
      return;
    }

    inFlightRef.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        title,
        description: form.description.trim(),
        options,
        startAt: form.startAt,
        endAt: form.endAt,
        startAtTs,
        endAtTs,
        academicYear: form.academicYear,
        status: form.status,
        visible: form.status === "open",
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, "polls", editing), payload);
        setNotice("บันทึกการแก้ไขหัวข้อโหวตแล้ว");
      } else {
        await addDoc(collection(db, "polls"), {
          ...payload,
          counts: {},
          voteCount: 0,
          createdAt: serverTimestamp(),
        });
        setNotice("สร้างหัวข้อโหวตแล้ว");
      }
      setOpen(false);
      setEditing(null);
      setForm(blankForm);
    } catch (cause) {
      setError(formatPollError(cause, "บันทึกหัวข้อโหวตไม่สำเร็จ"));
    } finally {
      inFlightRef.current = false;
      setSaving(false);
    }
  }

  async function setStatus(poll: Poll, status: "open" | "closed" | "draft") {
    if (!db || inFlightRef.current) return;
    if (poll.status === "deleting") {
      setError("หัวข้อนี้กำลังลบข้อมูลอยู่ สามารถกด “ลองลบอีกครั้ง” เพื่อลบต่อให้เสร็จ");
      return;
    }
    inFlightRef.current = true;
    setBusyPollId(poll.id);
    setError("");
    setNotice("");
    try {
      await updateDoc(doc(db, "polls", poll.id), {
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
    } catch (cause) {
      setError(formatPollError(cause, "เปลี่ยนสถานะหัวข้อโหวตไม่สำเร็จ"));
    } finally {
      inFlightRef.current = false;
      setBusyPollId(null);
    }
  }

  async function confirmDelete(closeFirst = false) {
    if (!db || !firebaseFunctions || !pendingDelete || inFlightRef.current) return;
    const target = pendingDelete;
    inFlightRef.current = true;
    setBusyPollId(target.id);
    setError("");
    setNotice("");
    try {
      if (closeFirst && target.status === "open") {
        await updateDoc(doc(db, "polls", target.id), {
          status: "closed",
          visible: false,
          updatedAt: serverTimestamp(),
        });
      }
      const deleteClosedPoll = httpsCallable<
        { pollId: string },
        { ok: boolean; deletedVoters: number; deletedEligibleVoters: number }
      >(firebaseFunctions, "deletePoll");
      const result = await deleteClosedPoll({ pollId: target.id });
      const deletedVoters = Number(result.data?.deletedVoters || 0);
      const deletedLegacy = Number(result.data?.deletedEligibleVoters || 0);
      const details = [
        deletedVoters > 0 ? `ประวัติการใช้สิทธิ์ ${deletedVoters} รายการ` : "",
        deletedLegacy > 0 ? `รายชื่อเดิม ${deletedLegacy} รายการ` : "",
      ].filter(Boolean);
      setNotice(
        details.length
          ? `ลบหัวข้อโหวต “${target.title}” แล้ว (ลบ${details.join(" และ ")})`
          : `ลบหัวข้อโหวต “${target.title}” เรียบร้อยแล้ว`,
      );
      setPendingDelete(null);
    } catch (cause) {
      setError(formatPollError(cause, "ลบหัวข้อโหวตไม่สำเร็จ"));
    } finally {
      inFlightRef.current = false;
      setBusyPollId(null);
    }
  }

  return (
    <div className="grid gap-4">
      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#211C8A]">จัดการระบบโหวตออนไลน์</h2>
            <p className="mt-1 text-xs text-[#817584]">
              สร้างหัวข้อ กำหนดตัวเลือกและช่วงเวลา เปิด–ปิดรับคะแนน · ตรวจสอบสิทธิ์อัตโนมัติเฉพาะบัญชี Google โรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {legacyTimeCount > 0 && (
              <button
                type="button"
                onClick={() => void migrateLegacyPollTimes()}
                disabled={saving || loading || busyPollId !== null}
                className="min-h-10 rounded-xl border border-[#e7dce8] px-3 text-xs font-semibold text-[#211C8A] disabled:opacity-50"
              >
                ปรับปรุงเวลาโพลเดิม ({legacyTimeCount})
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              disabled={saving}
              className="min-h-10 rounded-xl bg-[#94007D] px-4 text-sm font-semibold text-white transition hover:bg-[#7b0068] disabled:opacity-50"
            >
              + สร้างหัวข้อโหวต
            </button>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_200px]">
          <input
            aria-label="ค้นหาหัวข้อโหวต"
            className={inputClass}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหาหัวข้อโหวต..."
          />
          <select
            aria-label="กรองตามปีการศึกษา"
            className={inputClass}
            value={year}
            onChange={(event) => setYear(event.target.value)}
          >
            <option value="all">ทุกปีการศึกษา</option>
            {yearOptions.map((itemYear) => (
              <option key={itemYear} value={itemYear}>
                ปีการศึกษา {itemYear}
              </option>
            ))}
          </select>
        </div>
      </section>

      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="rounded-xl bg-white p-8 text-center text-sm text-[#817584]">กำลังโหลดหัวข้อโหวต...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#dfd0e1] bg-white p-8 text-center text-sm text-[#817584]">
          ยังไม่มีหัวข้อโหวตที่ตรงกับเงื่อนไขการค้นหา
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((poll) => {
            const counts = poll.counts || {};
            const total = getPollTotalVotes(poll);
            const badge = getStatusBadge(poll.status);
            const isBusy = busyPollId === poll.id;
            return (
              <article key={poll.id} className="rounded-2xl border border-[#eee6ef] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                    <h3 className="mt-3 font-bold text-[#211C8A]">{poll.title}</h3>
                    <p className="mt-1 text-xs text-[#817584]">
                      ปีการศึกษา {poll.academicYear || "ไม่ระบุ"} · {poll.startAt ? poll.startAt.replace("T", " ") : "ไม่กำหนดเวลาเริ่ม"} ถึง {poll.endAt ? poll.endAt.replace("T", " ") : "ไม่กำหนดเวลาปิด"}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold tabular-nums text-[#94007D]">{total.toLocaleString("th-TH")}</div>
                    <div className="text-xs text-[#817584]">ผู้ใช้สิทธิ์</div>
                  </div>
                </div>
                {poll.description && <p className="mt-3 text-sm leading-6 text-[#756879]">{poll.description}</p>}
                <div className="mt-4 grid gap-2">
                  {(poll.options || []).map((option, index) => {
                    const count = Number(counts[String(index)] ?? counts[option] ?? 0);
                    return (
                      <div key={`${poll.id}-${index}`} className="rounded-xl bg-[#faf6fb] p-3">
                        <div className="flex justify-between gap-3 text-sm">
                          <span>{index + 1}. {option}</span>
                          <strong className="shrink-0 tabular-nums">{count.toLocaleString("th-TH")} คะแนน</strong>
                        </div>
                        <div className="mt-2 h-1.5 rounded-full bg-[#eee6ef]">
                          <div
                            className="h-1.5 rounded-full bg-[#94007D]"
                            style={{ width: `${total ? Math.min(100, (count / total) * 100) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 rounded-xl bg-[#faf6fb] px-3 py-2 text-xs text-[#6c6070]">
                  สิทธิ์การลงคะแนน: ตรวจสอบอัตโนมัติเฉพาะบัญชี Google ของโรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th)
                </p>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  {poll.status !== "deleting" && (
                    <button
                      type="button"
                      disabled={isBusy || saving}
                      onClick={() => openEdit(poll)}
                      className="min-h-9 rounded-lg border border-[#e7dce8] px-3 py-2 text-sm font-semibold text-[#211C8A] disabled:opacity-50"
                    >
                      แก้ไข
                    </button>
                  )}
                  {poll.status === "open" ? (
                    <button
                      type="button"
                      disabled={isBusy || saving}
                      onClick={() => void setStatus(poll, "closed")}
                      className="min-h-9 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 disabled:opacity-50"
                    >
                      {isBusy ? "กำลังอัปเดต..." : "ปิดรับโหวต"}
                    </button>
                  ) : poll.status === "deleting" ? null : (
                    <button
                      type="button"
                      disabled={isBusy || saving}
                      onClick={() => void setStatus(poll, "open")}
                      className="min-h-9 rounded-lg bg-[#94007D] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {isBusy ? "กำลังอัปเดต..." : "เปิดรับโหวต"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy || saving}
                    onClick={() => {
                      setError("");
                      setNotice("");
                      setPendingDelete(poll);
                    }}
                    className="min-h-9 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    {poll.status === "deleting" ? "ลองลบอีกครั้ง" : "ลบ"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1c1022]/50 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && busyPollId !== pendingDelete.id) {
              setPendingDelete(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-poll-title"
            className="w-full max-w-md rounded-3xl border border-[#f0e5f1] bg-white p-6 shadow-2xl"
          >
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-50 text-xl font-bold text-red-700">
              !
            </div>
            <h2 id="delete-poll-title" className="mt-4 text-center text-lg font-bold text-[#211C8A]">
              {pendingDelete.status === "open" ? "หัวข้อนี้กำลังเปิดรับโหวต" : "ยืนยันการลบหัวข้อโหวต"}
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-[#6c6070]">
              {pendingDelete.status === "open"
                ? `หัวข้อ “${pendingDelete.title}” ยังเปิดรับคะแนนอยู่ หากต้องการลบ ระบบจะปิดรับโหวตก่อนแล้วจึงลบหัวข้อ คะแนนรวม และประวัติการใช้สิทธิ์อย่างถาวร`
                : `ต้องการลบหัวข้อ “${pendingDelete.title}” หรือไม่? ระบบจะลบหัวข้อ คะแนนรวม และประวัติการใช้สิทธิ์ทั้งหมดอย่างถาวร ไม่สามารถกู้คืนได้`}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={busyPollId === pendingDelete.id}
                onClick={() => setPendingDelete(null)}
                className="min-h-11 rounded-xl border border-[#e7dce8] px-4 text-sm font-semibold text-[#655a6b] disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={busyPollId === pendingDelete.id}
                onClick={() => void confirmDelete(pendingDelete.status === "open")}
                className="min-h-11 rounded-xl bg-red-600 px-5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {busyPollId === pendingDelete.id
                  ? "กำลังลบ..."
                  : pendingDelete.status === "open"
                    ? "ปิดรับโหวตและลบถาวร"
                    : "ยืนยันลบถาวร"}
              </button>
            </div>
          </section>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1c1022]/45 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="poll-editor-title"
        >
          <form
            onSubmit={save}
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 id="poll-editor-title" className="text-xl font-bold text-[#211C8A]">
                  {editing ? "แก้ไขหัวข้อโหวต" : "สร้างหัวข้อโหวตใหม่"}
                </h2>
                <p className="mt-1 text-xs text-[#817584]">
                  ผู้มีสิทธิ์โหวต: บัญชี Google ของโรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th)
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                aria-label="ปิดหน้าต่าง"
                onClick={() => setOpen(false)}
                className="grid size-9 place-items-center rounded-full bg-[#f6f0f7] text-lg disabled:opacity-50"
              >
                ×
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>
                หัวข้อโหวต *
                <input
                  required
                  className={inputClass}
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                คำอธิบาย
                <textarea
                  rows={3}
                  className={`${inputClass} py-3`}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                เริ่มรับคะแนน (เวลาไทย)
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={form.startAt}
                  onChange={(event) => setForm({ ...form, startAt: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                ปิดรับคะแนน (เวลาไทย)
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={form.endAt}
                  onChange={(event) => setForm({ ...form, endAt: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                ปีการศึกษา *
                <select
                  required
                  className={inputClass}
                  value={form.academicYear}
                  onChange={(event) => setForm({ ...form, academicYear: event.target.value })}
                >
                  <option value="">เลือกปีการศึกษา</option>
                  {formYearOptions.map((itemYear) => (
                    <option key={itemYear} value={itemYear}>
                      {itemYear}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                สถานะ
                <select
                  className={inputClass}
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value as PollForm["status"] })}
                >
                  <option value="draft">ฉบับร่าง</option>
                  <option value="open">เปิดรับโหวต</option>
                  <option value="closed">ปิดแล้ว</option>
                </select>
              </label>
              <div className="sm:col-span-2">
                <div className="mb-2 text-sm font-semibold text-[#34283a]">
                  ตัวเลือกการโหวต * (อย่างน้อย 3 ตัวเลือก)
                </div>
                {editingHasVotes && (
                  <p className="mb-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">
                    หัวข้อนี้มีคะแนนแล้ว จึงไม่สามารถแก้ไขรายการตัวเลือกได้ เพื่อรักษาความถูกต้องของผลคะแนน
                  </p>
                )}
                {form.options.map((optionValue, index) => (
                  <div key={index} className="mb-2 flex gap-2">
                    <input
                      className={inputClass}
                      disabled={editingHasVotes}
                      value={optionValue}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          options: form.options.map((old, idx) => (idx === index ? event.target.value : old)),
                        })
                      }
                      placeholder={`ตัวเลือกที่ ${index + 1}`}
                    />
                    {!editingHasVotes && form.options.length > 3 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            options: form.options.filter((_, idx) => idx !== index),
                          })
                        }
                        className="rounded-lg bg-red-50 px-3 text-sm font-semibold text-red-700"
                      >
                        ลบ
                      </button>
                    )}
                  </div>
                ))}
                {!editingHasVotes && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, options: [...form.options, ""] })}
                    className="text-sm font-semibold text-[#94007D]"
                  >
                    + เพิ่มตัวเลือก
                  </button>
                )}
              </div>
            </div>
            <p className="mt-4 rounded-xl bg-[#faf6fb] p-3 text-xs leading-5 text-[#6c6070]">
              ระบบตรวจสอบสิทธิ์อัตโนมัติด้วยบัญชี Google ของโรงเรียนที่ยืนยันแล้ว (@yantakao.ac.th) ป้องกันการโหวตซ้ำ และไม่เปิดเผยตัวเลือกของผู้ลงคะแนนรายบุคคล
            </p>
            <div className="mt-5 flex justify-end gap-2 border-t border-[#eee6ef] pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setOpen(false)}
                className="min-h-10 rounded-xl border border-[#e7dce8] px-4 py-2 text-sm font-semibold text-[#655a6b] disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-10 rounded-xl bg-[#94007D] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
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
