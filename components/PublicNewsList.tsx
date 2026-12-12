"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, or, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

type News = {
  id: string;
  title?: string;
  type?: string;
  content?: string;
  coverImage?: string;
  link?: string;
  academicYear?: string;
  eventDate?: string;
  eventEndDate?: string;
  startTime?: string;
  endTime?: string;
  visible?: boolean;
  status?: string;
};

function activityEnd(item: News) {
  if (!item.eventDate) return Number.POSITIVE_INFINITY;
  const date = item.eventEndDate || item.eventDate;
  const [storedYear, month, day] = date.split("-").map(Number);
  const year = storedYear >= 2400 ? storedYear - 543 : storedYear;
  const [hour, minute] = (item.endTime || "23:59").split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute, 59).getTime();
}

function activityStart(item: News) {
  if (!item.eventDate) return Number.MAX_SAFE_INTEGER;
  const [storedYear, month, day] = item.eventDate.split("-").map(Number);
  const year = storedYear >= 2400 ? storedYear - 543 : storedYear;
  const [hour, minute] = (item.startTime || "00:00").split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute).getTime();
}

function shortDate(value?: string) {
  if (!value) return "";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return value;
  const storedYear = Number(match[1]);
  const buddhistYear = (storedYear >= 2400 ? storedYear : storedYear + 543) % 100;
  return `${match[3]}/${match[2]}/${String(buddhistYear).padStart(2, "0")}`;
}

function scheduleLabel(item: News) {
  if (!item.eventDate) return "";
  const endDate = item.eventEndDate || item.eventDate;
  const dates = endDate === item.eventDate
    ? shortDate(item.eventDate)
    : `${shortDate(item.eventDate)} - ${shortDate(endDate)}`;
  const times = item.startTime && item.endTime
    ? `${item.startTime} - ${item.endTime} น.`
    : item.startTime ? `เริ่ม ${item.startTime} น.`
    : item.endTime ? `สิ้นสุด ${item.endTime} น.` : "";
  return `กิจกรรมเริ่ม ${dates}${times ? " • " + times : ""}`;
}

function ActivityCards({ items, ended, now }: { items: News[]; ended: boolean; now: number }) {
  if (!items.length) {
    return (
      <p className="rounded-2xl border border-dashed border-[#e6dce4] bg-[#fcf9fc] px-5 py-8 text-center text-sm text-[#817584]">
        {ended ? "ยังไม่มีกิจกรรมที่สิ้นสุดแล้ว" : "ยังไม่มีกิจกรรมที่กำลังจัดหรือกำลังจะจัด"}
      </p>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const isOngoing = activityStart(item) <= now && activityEnd(item) >= now;
        const safeLink = item.link && /^https:\/\//i.test(item.link) ? item.link : undefined;
        const safeImage = item.coverImage && (/^https:\/\//i.test(item.coverImage) || item.coverImage.startsWith("/api/media/")) ? item.coverImage : undefined;
        return (
          <article key={item.id} className="overflow-hidden rounded-2xl border border-[#f0eaf2] bg-white">
            {safeImage && (
              safeLink ? (
                <a href={safeLink} target="_blank" rel="noreferrer" aria-label={`เปิดรายละเอียด ${item.title || "กิจกรรม"}`}>
                  <img src={safeImage} alt={item.title || "ภาพกิจกรรม"} className="h-52 w-full object-cover" />
                </a>
              ) : (
                <img src={safeImage} alt={item.title || "ภาพกิจกรรม"} className="h-52 w-full object-cover" />
              )
            )}
            <div className="p-5">
              <span className={ended
                ? "inline-flex rounded-full bg-[#f3f0f4] px-3 py-1 text-xs font-semibold text-[#716b7c]"
                : isOngoing
                  ? "inline-flex rounded-full bg-[#dcfce7] px-3 py-1 text-xs font-semibold text-[#14532d]"
                  : "inline-flex rounded-full bg-[#ffecf5] px-3 py-1 text-xs font-semibold text-[#94007d]"
              }>
                {ended ? "สิ้นสุดแล้ว" : isOngoing ? "กำลังจัดกิจกรรม" : "เร็ว ๆ นี้"}
              </span>
              <h3 className="mt-3 text-base font-bold leading-7 text-[#211c8a]">{item.title || "กิจกรรม"}</h3>
              {item.content && <p className="mt-2 whitespace-pre-line text-sm leading-7 text-[#716b7c]">{item.content}</p>}
              {scheduleLabel(item) && <p className="mt-3 border-t border-[#f0eaf2] pt-3 text-xs font-medium leading-6 text-[#817584]">{scheduleLabel(item)}</p>}
              {safeLink && <a href={safeLink} target="_blank" rel="noreferrer" className="mt-4 inline-flex text-sm font-semibold text-[#94007d] hover:underline">ข้อมูลเพิ่มเติม →</a>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default function PublicNewsList({ type = "กิจกรรม" }: { type?: "ประกาศ" | "กิจกรรม" }) {
  const [items, setItems] = useState<News[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [activeAcademicYear, setActiveAcademicYear] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(doc(db, "settings", "global"), (snapshot) => {
      const configuredYear = String(snapshot.data()?.activeAcademicYear || "");
      setActiveAcademicYear(/^25\\d{2}$/.test(configuredYear) ? configuredYear : "");
    }, (snapshotError) => {
      console.error("Could not load the active academic year:", snapshotError);
      setActiveAcademicYear("");
    });
  }, []);

  useEffect(() => {
    if (!db) {
      setError("ระบบข้อมูลยังไม่พร้อมใช้งาน");
      setLoading(false);
      return;
    }
    return onSnapshot(
      query(collection(db, "news"), or(where("status", "==", "published"), where("visible", "==", true))),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as News)
          .filter((item) => item.status === "published" || item.visible === true)
          .filter((item) => (type === "กิจกรรม" ? item.type === "กิจกรรม" : item.type !== "กิจกรรม"));
        setItems(rows);
        setLoading(false);
        setError("");
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      },
    );
  }, [type]);

  const isActivity = type === "กิจกรรม";
  const { currentItems, endedItems } = useMemo(() => {
    if (!isActivity) return { currentItems: items, endedItems: [] as News[] };
    const yearItems = activeAcademicYear
      ? items.filter((item) => !item.academicYear || String(item.academicYear) === activeAcademicYear)
      : [];
    const current = yearItems.filter((item) => activityEnd(item) >= now)
      .sort((a, b) => activityStart(a) - activityStart(b));
    const ended = yearItems.filter((item) => activityEnd(item) < now)
      .sort((a, b) => activityEnd(b) - activityEnd(a));
    return { currentItems: current, endedItems: ended };
  }, [items, isActivity, now, activeAcademicYear]);

  if (loading) {
    return <p className="mt-8 rounded-2xl bg-[#fcf9fc] p-10 text-center text-sm text-[#716b7c]">กำลังโหลด{type}...</p>;
  }
  if (error) {
    return <p role="alert" className="mt-8 rounded-2xl bg-red-50 p-5 text-sm text-red-700">ไม่สามารถโหลดข้อมูลได้ในขณะนี้</p>;
  }

  if (!isActivity) {
    return (
      <section className="mt-8">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-[#fcf9fc] px-6 py-12 text-center">
            <p className="font-bold text-[#13087d]">ยังไม่มี{type}ที่เผยแพร่</p>
            <p className="mt-2 text-sm text-[#716b7c]">เมื่อมี{type}ที่เผยแพร่แล้ว จะนำมาแสดงในหน้านี้</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-2xl border border-[#f0eaf2] bg-white">
                {item.coverImage && (/^https:\/\//i.test(item.coverImage) || item.coverImage.startsWith("/api/media/")) && (
                  <img src={item.coverImage} alt={item.title || type} className="aspect-[8/3] w-full object-cover" />
                )}
                <div className="px-5 py-4">
                  <h2 className="text-base font-extrabold text-[#13087d]">{item.title || type}</h2>
                  {item.content && <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#716b7c]">{item.content}</p>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="mt-2 space-y-12">
      <div>
        <div className="mb-5 flex items-center gap-3">
          <span className="h-7 w-1 rounded-full bg-[#94007d]" />
          <h2 className="text-xl font-extrabold text-[#211c8a] md:text-2xl">กิจกรรมที่กำลังจัด</h2>
        </div>
        <ActivityCards items={currentItems} ended={false} now={now} />
      </div>
      <div>
        <div className="mb-5 flex items-center gap-3">
          <span className="h-7 w-1 rounded-full bg-[#b8aebb]" />
          <h2 className="text-xl font-extrabold text-[#55414d] md:text-2xl">กิจกรรมที่สิ้นสุดแล้ว</h2>
        </div>
        <ActivityCards items={endedItems} ended now={now} />
      </div>
    </section>
  );
}
