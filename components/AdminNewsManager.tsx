"use client";
import { editMedia } from "@/lib/media-edits";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import ImageUploadField from "@/components/ImageUploadField";
import AdminLivePreview from "@/components/AdminLivePreview";
import { useAcademicYears } from "@/lib/useAcademicYears";
import { useActiveAcademicYear } from "@/lib/useActiveAcademicYear";

type NewsItem = {
  id: string;
  title: string;
  type?: string;
  featured?: boolean;
  content?: string;
  coverImage?: string;
  publishAt?: string;
  link?: string;
  academicYear?: string | number;
  year?: string | number;
  academic_year?: string | number;
  eventDate?: string;
  eventEndDate?: string;
  startTime?: string;
  endTime?: string;
  status?: "draft" | "published" | "scheduled";
  updatedAt?: { toDate?: () => Date } | string;
  visible?: boolean;
};

function isActivityItem(item: NewsItem) {
  const rawType = String(item.type ?? (item as NewsItem & { category?: string; contentType?: string }).category ??
    (item as NewsItem & { contentType?: string }).contentType ?? "").trim().toLocaleLowerCase("th");

  if (["กิจกรรม", "activity", "activities", "event", "events"].includes(rawType)) return true;
  if (["ประกาศ", "announcement", "announcements", "news"].includes(rawType)) return false;

  return Boolean(item.eventDate || item.eventEndDate || item.startTime || item.endTime);
}

const emptyForm = {
  title: "",
  type: "ประกาศ",
  content: "",
  coverImage: "",
  link: "",
  academicYear: "",
  eventDate: "",
  eventEndDate: "",
  startTime: "",
  endTime: "",
  status: "draft" as "draft" | "published" | "scheduled",
};

const statusLabels = {
  draft: "ฉบับร่าง",
  published: "เผยแพร่แล้ว",
  scheduled: "ตั้งเวลาเผยแพร่",
};

export default function AdminNewsManager() {
  const academicYears = useAcademicYears();
  const activeAcademicYear = useActiveAcademicYear();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ทั้งหมด");
  const [typeFilter, setTypeFilter] = useState("ประกาศ");
  const [yearFilter, setYearFilter] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);
  useEffect(() => { if (activeAcademicYear) setYearFilter(activeAcademicYear); }, [activeAcademicYear]);

  useEffect(() => {
    if (!db) {
      setError("ยังไม่ได้เชื่อมต่อ Firebase Firestore");
      setLoading(false);
      return;
    }
    const unsubscribe = onSnapshot(
      collection(db, "news"),
      (snapshot) => {
        const rows = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as NewsItem[];
        rows.sort((a, b) => {
          const dateValue = (value: NewsItem["updatedAt"]) => {
            if (typeof value === "string") return new Date(value).getTime();
            return value?.toDate?.().getTime() ?? 0;
          };
          return dateValue(b.updatedAt) - dateValue(a.updatedAt);
        });
        setItems(rows);
        setLoading(false);
        setError("");
      },
      (err) => {
        setError(err.message || "โหลดรายการไม่สำเร็จ");
        setLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  const visibleItems = useMemo(
    () =>
      items.filter((item) => {
        const itemYear = String(item.academicYear ?? item.academic_year ?? item.year ?? activeAcademicYear ?? "");
        const matchesYear = !yearFilter || itemYear === String(yearFilter);
        const normalizedType = isActivityItem(item) ? "กิจกรรม" : "ประกาศ";
        const matchesType = typeFilter === "ทั้งหมด" || normalizedType === typeFilter;
        const matchesStatus =
          statusFilter === "ทั้งหมด" ||
          statusLabels[item.status || "draft"] === statusFilter;
        const matchesQuery = (item.title || "")
          .toLocaleLowerCase("th")
          .includes(query.toLocaleLowerCase("th"));
        return matchesYear && matchesType && matchesStatus && matchesQuery;
      }),
    [items, query, statusFilter, typeFilter, yearFilter, activeAcademicYear],
  );

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyForm, academicYear: yearFilter });
    setEditorOpen(true);
    setError("");
    setNotice("");
  }

  function openEdit(item: NewsItem) {
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      type: isActivityItem(item) ? "กิจกรรม" : "ประกาศ",
      content: item.content || "",
      coverImage: item.coverImage || "",
      link: item.link || "",
      academicYear: String(item.academicYear ?? item.academic_year ?? item.year ?? activeAcademicYear ?? ""),
      eventDate: item.eventDate || "",
      eventEndDate: item.eventEndDate || "",
      startTime: item.startTime || "",
      endTime: item.endTime || "",
      status: item.status === "published" ? "published" : item.status === "scheduled" ? "scheduled" : "draft",
    });
    setEditorOpen(true);
    setError("");
    setNotice("");
  }

  async function saveNews(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || !form.title.trim()) return;
    if (form.type === "กิจกรรม") {
      if (!form.eventDate) {
        setError("กรุณาระบุวันที่เริ่มกิจกรรม");
        return;
      }
      if (form.eventEndDate && form.eventEndDate < form.eventDate) {
        setError("วันที่สิ้นสุดต้องไม่อยู่ก่อนวันที่เริ่มกิจกรรม");
        return;
      }
      if (form.eventDate === (form.eventEndDate || form.eventDate) && form.startTime && form.endTime && form.endTime <= form.startTime) {
        setError("เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มกิจกรรม");
        return;
      }
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const isScheduled = form.status === "scheduled";
      const payload = {
        ...form,
        title: form.title.trim(),
        content: form.content.trim(),
        eventEndDate: form.eventEndDate || form.eventDate,
        visible: form.status === "published",
        ...(isScheduled
          ? {}
          : {
              publishedAt: form.status === "published" ? serverTimestamp() : null,
              publishAtTimestamp: null,
            }),
        updatedAt: serverTimestamp(),
      };
      if (editingId) {
        await editMedia(doc(db, "news", editingId), payload);
        setNotice("แก้ไขรายการเรียบร้อยแล้ว");
      } else {
        await addDoc(collection(db, "news"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setNotice("เพิ่มรายการเรียบร้อยแล้ว");
      }
      setEditorOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      // Switch the list to the type and academic year that were just saved.
      setTypeFilter(form.type);
      if (form.academicYear) setYearFilter(form.academicYear);
      setStatusFilter("ทั้งหมด");
      setQuery("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function removeNews(item: NewsItem) {
    if (!db || !window.confirm(`ยืนยันลบ “${item.title}” หรือไม่?`)) return;
    setError("");
    setNotice("");
    try {
      await editMedia(doc(db, "news", item.id), null);
      setNotice("ลบรายการเรียบร้อยแล้ว");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบข้อมูลไม่สำเร็จ");
    }
  }

  async function changeStatus(item: NewsItem, status: "draft" | "published") {
    if (!db) return;
    setError("");
    setNotice("");
    try {
      await updateDoc(doc(db, "news", item.id), {
        status,
        visible: status === "published",
        publishAtTimestamp: null,
        publishedAt: status === "published" ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      });
      setNotice(status === "published" ? "เผยแพร่รายการแล้ว" : "เปลี่ยนเป็นฉบับร่างแล้ว");
    } catch (err) {
      setError(err instanceof Error ? err.message : "เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  const inputClass =
    "min-h-11 w-full rounded-xl border border-[#e7dce8] bg-white px-3.5 text-sm outline-none focus:border-[#94007D] focus:ring-2 focus:ring-[#94007D]/10";
  const labelClass = "grid gap-1.5 text-sm font-medium text-[#34283a]";

  return (
    <div className="grid gap-4">
      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#211C8A]">จัดการประกาศและกิจกรรม</h2>
            <p className="mt-1 text-xs text-[#817584]">แยกประเภทเนื้อหาและแบบฟอร์มตามการใช้งาน</p>
          </div>
          <button onClick={openCreate} className="min-h-10 rounded-xl bg-[#94007D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7b0068]">+ เพิ่มรายการ</button>
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_minmax(190px,220px)_180px_180px]">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาชื่อประกาศหรือกิจกรรม..." className={inputClass} />
          <div role="tablist" aria-label="ประเภทเนื้อหา" className="flex min-w-0 items-center gap-1 rounded-xl border border-[#e7dce8] bg-[#faf7fb] p-1">
            {(["ประกาศ", "กิจกรรม"] as const).map((type) => {
              const count = items.filter((item) => {
                const itemYear = String(item.academicYear ?? item.academic_year ?? item.year ?? activeAcademicYear ?? "");
                return (!yearFilter || itemYear === String(yearFilter)) &&
                  (type === "กิจกรรม" ? isActivityItem(item) : !isActivityItem(item));
              }).length;
              return <button key={type} type="button" role="tab" aria-selected={typeFilter === type} onClick={() => { setTypeFilter(type); setStatusFilter("ทั้งหมด"); setQuery(""); }} className={`flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition sm:px-3 ${typeFilter === type ? "bg-white text-[#94007D] shadow-sm" : "text-[#817584] hover:text-[#211C8A]"}`}><span>{type}</span><span className="text-xs tabular-nums opacity-70">({count})</span></button>;
            })}
          </div>
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={inputClass}>
            {Array.from(new Set([...academicYears, ...(activeAcademicYear ? [activeAcademicYear] : [])])).sort((a, b) => Number(b) - Number(a)).map((year) => <option key={year} value={year}>ปีการศึกษา {year}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
            {["ทั้งหมด", "ฉบับร่าง", "เผยแพร่แล้ว", "ตั้งเวลาเผยแพร่"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>
      </section>

      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section className="rounded-2xl border border-[#eee6ef] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-[#211C8A]">รายการ{typeFilter === "ทั้งหมด" ? "ประกาศและกิจกรรม" : typeFilter}</h2>
          <span className="text-xs text-[#817584]">{visibleItems.length} รายการ</span>
        </div>
        {loading ? (
          <p className="rounded-xl bg-[#faf6fb] p-6 text-center text-sm text-[#817584]">กำลังโหลดข้อมูลจาก Firestore...</p>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfd0e1] bg-[#fdfafd] p-8 text-center">
            <p className="font-semibold text-[#55465b]">ยังไม่มีรายการในหมวดนี้ของปีการศึกษานี้</p>
            <p className="mt-1 text-sm text-[#8c7f90]">กด “สร้างประกาศหรือกิจกรรม” เพื่อเพิ่มรายการแรก</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {visibleItems.map((item) => (
              <article key={item.id} className="flex flex-col justify-between gap-3 rounded-xl border border-[#f0eaf2] p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-start gap-3">
                  {item.coverImage && (/^https:\/\//i.test(item.coverImage) || item.coverImage.startsWith("/api/media/")) && <img src={item.coverImage} alt={item.title || "ภาพประกอบ"} className="h-20 w-28 shrink-0 rounded-lg border border-[#eee6ef] bg-[#faf7fb] object-cover sm:h-24 sm:w-36" />}
                  <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === "published" ? "bg-emerald-50 text-emerald-700" : item.status === "scheduled" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>{statusLabels[item.status || "draft"]}</span>
                    <span className="text-xs text-[#817584]">{item.type === "กิจกรรม" ? "กิจกรรม" : "ประกาศ"} · ปีการศึกษา {item.academicYear || activeAcademicYear}</span>
                  </div>
                  <h3 className="font-semibold text-[#2e2532]">{item.title}</h3>
                  {item.type === "กิจกรรม" && item.eventDate && (
                    <p className="mt-1 text-xs text-[#817584]">
                      {item.eventDate}{item.eventEndDate && item.eventEndDate !== item.eventDate ? " – " + item.eventEndDate : ""}
                      {item.startTime ? " · " + item.startTime : ""}{item.endTime ? " – " + item.endTime : ""}
                    </p>
                  )}
                  {item.status === "scheduled" && item.publishAt && <p className="mt-1 text-xs font-medium text-blue-700">กำหนดเผยแพร่: {item.publishAt.replace("T", " ") } (เวลาไทย)</p>}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button onClick={() => openEdit(item)} className="min-h-9 rounded-lg border border-[#e7dce8] px-3 text-sm font-semibold text-[#211C8A] hover:bg-[#FFECF5]">แก้ไข</button>
                  {item.status === "published" ? (
                    <button onClick={() => changeStatus(item, "draft")} className="min-h-9 rounded-lg border border-[#e7dce8] px-3 text-sm font-semibold text-[#6c6070]">ถอดเผยแพร่</button>
                  ) : (
                    <button onClick={() => changeStatus(item, "published")} className="min-h-9 rounded-lg bg-[#94007D] px-3 text-sm font-semibold text-white">เผยแพร่</button>
                  )}
                  <button onClick={() => removeNews(item)} className="min-h-9 rounded-lg bg-red-50 px-3 text-sm font-semibold text-red-700 hover:bg-red-100">ลบ</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1c1022]/45 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true">
          <form onSubmit={saveNews} className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#94007D]">ประกาศและกิจกรรม</p>
                <h2 className="mt-1 text-xl font-bold text-[#211C8A]">{editingId ? `แก้ไข${form.type}` : `เพิ่ม${form.type}`}</h2>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} aria-label="ปิด" className="grid size-9 place-items-center rounded-full bg-[#f6f0f7] text-lg">×</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>หัวข้อ{form.type} *
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder={form.type === "กิจกรรม" ? "ระบุชื่อกิจกรรม" : "ระบุหัวข้อประกาศ"} />
              </label>
              <label className={labelClass}>ประเภท
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}><option>ประกาศ</option><option>กิจกรรม</option></select>
              </label>
              {form.type === "กิจกรรม" && (
                <div className="grid gap-3 rounded-xl border border-[#eee6ef] bg-[#fdfafd] p-4 sm:col-span-2 sm:grid-cols-2">
                  <p className="text-sm font-semibold text-[#211C8A] sm:col-span-2">กำหนดวันและเวลาจัดกิจกรรม</p>
                  <label className={labelClass}>วันที่เริ่มกิจกรรม *
                    <input required type="date" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value, eventEndDate: form.eventEndDate && form.eventEndDate < e.target.value ? e.target.value : form.eventEndDate })} className={inputClass} />
                  </label>
                  <label className={labelClass}>วันที่สิ้นสุดกิจกรรม
                    <input type="date" min={form.eventDate || undefined} value={form.eventEndDate} onChange={(e) => setForm({ ...form, eventEndDate: e.target.value })} className={inputClass} />
                    <span className="text-xs font-normal text-[#817584]">หากจัดวันเดียว ไม่ต้องระบุวันที่สิ้นสุด</span>
                  </label>
                  <label className={labelClass}>เวลาเริ่มกิจกรรม
                    <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className={inputClass} />
                  </label>
                  <label className={labelClass}>เวลาสิ้นสุดกิจกรรม
                    <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className={inputClass} />
                  </label>
                  <p className="text-xs font-normal text-[#817584] sm:col-span-2">ระบบจะเรียงกิจกรรมตามวันเริ่มต้น แสดงระหว่างจัดกิจกรรม และซ่อนเมื่อสิ้นสุดแล้ว</p>
                </div>
              )}
              <label className={labelClass}>ปีการศึกษา
                <select value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} className={inputClass}>{academicYears.map((year) => <option key={year}>{year}</option>)}</select>
              </label>
              <div className="sm:col-span-2">
                <label className={labelClass}>รายละเอียด
                  <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className={inputClass} rows={5} placeholder={`เขียนรายละเอียด${form.type}`} />
                </label>
              </div>
              <div className="sm:col-span-2">
                <ImageUploadField label={form.type === "ประกาศ" ? "ภาพประกาศ" : "ภาพกิจกรรม (ไม่บังคับ)"} value={form.coverImage} onChange={(url) => setForm({ ...form, coverImage: url })} folder={form.type === "ประกาศ" ? "announcements" : "activities"} hint={form.type === "ประกาศ" ? "แนะนำขนาด 1600 × 600 px (อัตราส่วน 8:3) เพื่อให้พอดีกับแบนเนอร์หน้าแรก" : "แนะนำขนาด 1200 × 675 px (อัตราส่วน 16:9) เพื่อให้ภาพกิจกรรมแสดงผลคมชัด"} />
              </div>
              <label className={`${labelClass} sm:col-span-2`}>{form.type === "ประกาศ" ? "ลิงก์ปลายทาง (ไม่บังคับ)" : "ลิงก์เพิ่มเติม (ไม่บังคับ)"}
                <input type="url" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className={inputClass} placeholder="https://..." />
                {form.type === "ประกาศ" && <span className="text-xs font-normal text-[#817584]">หากใส่ลิงก์ ผู้เข้าชมสามารถกดภาพประกาศเพื่อเปิดหน้านั้นได้</span>}
              </label>
              <label className={`${labelClass} sm:col-span-2`}>สถานะ
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as typeof form.status })} className={inputClass}>
                  <option value="draft">ฉบับร่าง</option>
                  {form.status === "scheduled" && <option value="scheduled">ตั้งเวลาเผยแพร่ (คงกำหนดเดิม)</option>}
                  <option value="published">เผยแพร่แล้ว</option>
                </select>
                {form.status === "scheduled" && (
                  <span className="text-xs font-normal text-blue-700">รายการนี้ตั้งเวลาเผยแพร่ไว้ การบันทึกจะคงกำหนดเวลาเดิมจนกว่าคุณจะเปลี่ยนสถานะเอง</span>
                )}
              </label>
            </div>
            <div className="mt-5"><AdminLivePreview title={form.title} subtitle={form.type + " · สภานักเรียน"} description={form.content} imageUrl={form.coverImage} metadata={form.academicYear ? "ปีการศึกษา " + form.academicYear + (form.eventDate ? " · " + form.eventDate : "") : ""} eyebrow="ตัวอย่างการแสดงผลประกาศและกิจกรรม" /></div>
            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-[#eee6ef] pt-4">
              <button type="button" onClick={() => setEditorOpen(false)} className="min-h-10 rounded-xl border border-[#e7dce8] px-4 text-sm font-semibold text-[#211C8A]">ยกเลิก</button>
              <button disabled={saving} type="submit" className="min-h-10 rounded-xl bg-[#94007D] px-5 text-sm font-semibold text-white disabled:opacity-60">{saving ? "กำลังบันทึก..." : "บันทึกลงฐานข้อมูล"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
