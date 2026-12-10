"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import AdminLivePreview from "@/components/AdminLivePreview";
import ImageUploadField from "@/components/ImageUploadField";

type NewsItem = {
  id: string;
  title: string;
  type?: string;
  featured?: boolean;
  summary?: string;
  content?: string;
  coverImage?: string;
  eventDate?: string;
  publishAt?: string;
  link?: string;
  academicYear?: string;
  status?: "draft" | "published" | "scheduled";
  updatedAt?: { toDate?: () => Date } | string;
};

const emptyForm = {
  title: "",
  type: "ประกาศ",
  featured: false,
  summary: "",
  content: "",
  coverImage: "",
  eventDate: "",
  publishAt: "",
  link: "",
  academicYear: "2569",
  status: "draft" as "draft" | "published" | "scheduled",
};

const statusLabels = {
  draft: "ฉบับร่าง",
  published: "เผยแพร่แล้ว",
  scheduled: "ตั้งเวลาเผยแพร่",
};

export default function AdminNewsManager() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ทั้งหมด");
  const [typeFilter, setTypeFilter] = useState("ทั้งหมด");
  const [yearFilter, setYearFilter] = useState("2569");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);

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
        const matchesYear = (item.academicYear || "2569") === yearFilter;
        const normalizedType = item.type === "กิจกรรม" ? "กิจกรรม" : "ประกาศ";
        const matchesType = typeFilter === "ทั้งหมด" || normalizedType === typeFilter;
        const matchesStatus =
          statusFilter === "ทั้งหมด" ||
          statusLabels[item.status || "draft"] === statusFilter;
        const matchesQuery = (item.title || "")
          .toLocaleLowerCase("th")
          .includes(query.toLocaleLowerCase("th"));
        return matchesYear && matchesType && matchesStatus && matchesQuery;
      }),
    [items, query, statusFilter, typeFilter, yearFilter],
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
      type: item.type === "กิจกรรม" ? "กิจกรรม" : "ประกาศ",
      featured: item.featured === true,
      summary: item.summary || "",
      content: item.content || "",
      coverImage: item.coverImage || "",
      eventDate: item.eventDate || "",
      publishAt: item.publishAt || "",
      link: item.link || "",
      academicYear: item.academicYear || "2569",
      status: item.status || "draft",
    });
    setEditorOpen(true);
    setError("");
    setNotice("");
  }

  async function saveNews(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || !form.title.trim()) return;
    if (form.type === "ประกาศ" && form.featured && !form.coverImage) {
      setError("กรุณาอัปโหลดภาพก่อนเพิ่มประกาศนี้ลงสไลด์หน้าแรก");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      let publishAtTimestamp: Timestamp | null = null;
      if (form.status === "scheduled") {
        if (!form.publishAt) {
          setError("กรุณากำหนดวันและเวลาเผยแพร่ก่อนตั้งเวลา");
          setSaving(false);
          return;
        }
        // datetime-local has no timezone; interpret the selected time as Thailand time (UTC+7).
        const scheduledDate = new Date(`${form.publishAt}:00+07:00`);
        if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
          setError("เวลาเผยแพร่ต้องเป็นเวลาในอนาคต");
          setSaving(false);
          return;
        }
        publishAtTimestamp = Timestamp.fromDate(scheduledDate);
      }
      const payload = {
        ...form,
        title: form.title.trim(),
        featured: form.type === "ประกาศ" && form.featured,
        publishAtTimestamp,
        visible: form.status === "published",
        publishedAt: form.status === "published" ? serverTimestamp() : null,
        updatedAt: serverTimestamp(),
      };
      if (editingId) {
        await updateDoc(doc(db, "news", editingId), payload);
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
      await deleteDoc(doc(db, "news", item.id));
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
            <p className="mt-1 text-xs text-[#817584]">ข้อมูลในส่วนนี้เชื่อมต่อ Firestore และอัปเดตแบบเรียลไทม์</p>
          </div>
          <button onClick={openCreate} className="min-h-10 rounded-xl bg-[#94007D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7b0068]">+ สร้างประกาศหรือกิจกรรม</button>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_160px_180px_180px]">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาชื่อประกาศหรือกิจกรรม..." className={inputClass} />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={inputClass}><option>ทั้งหมด</option><option>ประกาศ</option><option>กิจกรรม</option></select>
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={inputClass}>
            {["2569", "2568", "2567", "2566", "2565"].map((year) => <option key={year} value={year}>ปีการศึกษา {year}</option>)}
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
          <h2 className="font-bold text-[#211C8A]">รายการประกาศและกิจกรรม</h2>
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
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === "published" ? "bg-emerald-50 text-emerald-700" : item.status === "scheduled" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>{statusLabels[item.status || "draft"]}</span>
                    <span className="text-xs text-[#817584]">{item.type === "กิจกรรม" ? "กิจกรรม" : "ประกาศ"} · ปีการศึกษา {item.academicYear || "2569"}</span>
                  </div>
                  <h3 className="font-semibold text-[#2e2532]">{item.title}</h3>
                  {item.featured && item.type !== "กิจกรรม" && <span className="mt-1 inline-flex w-fit rounded-full bg-[#FFECF5] px-2.5 py-1 text-xs font-semibold text-[#94007D]">ประกาศเด่นหน้าแรก</span>}
                  {item.summary && <p className="mt-1 line-clamp-2 text-sm text-[#817584]">{item.summary}</p>}
                  {item.status === "scheduled" && item.publishAt && <p className="mt-1 text-xs font-medium text-blue-700">กำหนดเผยแพร่: {item.publishAt.replace("T", " ") } (เวลาไทย)</p>}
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
                <p className="text-xs font-semibold text-[#94007D]">Y.P. ADMIN / CONTENT</p>
                <h2 className="mt-1 text-xl font-bold text-[#211C8A]">{editingId ? "แก้ไขประกาศหรือกิจกรรม" : "สร้างประกาศหรือกิจกรรม"}</h2>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} aria-label="ปิด" className="grid size-9 place-items-center rounded-full bg-[#f6f0f7] text-lg">×</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>หัวข้อประกาศ / กิจกรรม *
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder="ระบุชื่อประกาศหรือกิจกรรม" />
              </label>
              <label className={labelClass}>ประเภท
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}><option>ประกาศ</option><option>กิจกรรม</option></select>
              </label>
              <label className={labelClass}>ปีการศึกษา
                <select value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} className={inputClass}>{["2569", "2568", "2567", "2566", "2565"].map((year) => <option key={year}>{year}</option>)}</select>
              </label>
              <label className={labelClass}>วันที่เกี่ยวข้อง (ถ้ามี)
                <input type="date" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} className={inputClass} />
              </label>
              {form.type === "ประกาศ" && (
                <label className="sm:col-span-2 flex items-start gap-3 rounded-xl border border-[#ead6e8] bg-[#fff8fc] p-3.5 text-sm text-[#34283a]">
                  <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} className="mt-0.5 size-4 accent-[#94007D]" />
                  <span><strong className="block">เพิ่มภาพนี้ลงสไลด์ประกาศหน้าแรก</strong><span className="mt-0.5 block text-xs text-[#817584]">ภาพจะแสดงเป็นแบนเนอร์ประกาศเด่นบนหน้าแรก แนะนำขนาด 1600 × 600 พิกเซล (อัตราส่วน 8:3) เพื่อให้ภาพคมชัดและจัดวางได้สวยงาม</span></span>
                </label>
              )}
              <label className={labelClass}>กำหนดเวลาเผยแพร่ (เวลาไทย)
                <input type="datetime-local" value={form.publishAt} onChange={(e) => setForm({ ...form, publishAt: e.target.value })} className={inputClass} />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>คำโปรย
                <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className={inputClass} placeholder="สรุปสั้น ๆ สำหรับแสดงในการ์ด" />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>รายละเอียด
                <textarea rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full rounded-xl border border-[#e7dce8] px-3.5 py-3 text-sm outline-none focus:border-[#94007D]" placeholder="เขียนรายละเอียดประกาศหรือกิจกรรม..." />
              </label>
              <div className="sm:col-span-2">
                <ImageUploadField label="ภาพประกาศ / ภาพกิจกรรม" value={form.coverImage} onChange={(url) => setForm({ ...form, coverImage: url })} folder="announcements" hint="ประกาศที่เลือกเป็นประกาศเด่นหน้าแรกควรมีภาพ เพื่อให้ปรากฏในสไลด์ภาพ" />
              </div>
              <label className={`${labelClass} sm:col-span-2`}>ลิงก์เพิ่มเติม (ไม่บังคับ)
                <input type="url" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className={inputClass} placeholder="https://..." />
                <span className="text-xs font-normal text-[#817584]">ใส่ URL เว็บไซต์หรือหน้ารายละเอียดที่เกี่ยวข้องได้ตามต้องการ หากไม่มีลิงก์ให้เว้นว่าง ระบบจะไม่แสดงปุ่มบนหน้าเว็บ</span>
              </label>
              <label className={`${labelClass} sm:col-span-2`}>สถานะ
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as typeof form.status })} className={inputClass}>
                  <option value="draft">ฉบับร่าง</option><option value="published">เผยแพร่แล้ว</option><option value="scheduled">ตั้งเวลาเผยแพร่ (ต้องกำหนดวันและเวลาก่อน)</option>
                </select>
              </label>
            </div>
            <div className="mt-5">
              <AdminLivePreview title={form.title} subtitle={form.type} description={form.summary || form.content} imageUrl={form.coverImage} metadata={form.eventDate ? new Date(form.eventDate+"T00:00:00").toLocaleDateString("th-TH") : "ปีการศึกษา "+form.academicYear} status={form.status==="published"?"พร้อมเผยแพร่":form.status==="scheduled"?"ตั้งเวลาเผยแพร่":"ฉบับร่าง"} />
            </div>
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
