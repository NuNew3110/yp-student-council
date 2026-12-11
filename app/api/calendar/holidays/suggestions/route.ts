import { NextResponse } from "next/server";
import { loadCalendarSources } from "@/lib/kapook-calendar";

export const revalidate = 21600;

function thailandCalendarYear() {
  return Number(new Intl.DateTimeFormat("en", {
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date()));
}

export async function GET() {
  const year = thailandCalendarYear();
  const result = await loadCalendarSources([year, year + 1, year + 2]);

  const candidates = result.holidays.map((item) => {
    const fromKapook = item.sources.includes("kapook");
    return {
      date: item.date,
      title: item.title,
      category: "observance" as const,
      sourceName: item.sources.length > 1
        ? "Kapook Calendar + Google Calendar"
        : fromKapook ? "Kapook Calendar" : "Google Calendar",
      verificationNote: fromKapook
        ? "นำเข้าจากรายการวันสำคัญของ Kapook โดยใช้เป็นแหล่งข้อมูลหลัก"
        : "รายการเสริมจาก Google Calendar ซึ่งไม่มีใน Kapook",
      origin: "source" as const,
      sources: item.sources,
    };
  });

  const sourceChecks = [
    {
      id: "kapook",
      name: "Kapook Calendar — แหล่งข้อมูลหลัก",
      reachable: result.kapookAvailable,
      status: result.kapookAvailable ? 200 : null,
    },
    {
      id: "google",
      name: "Google Calendar — แหล่งข้อมูลเสริม",
      reachable: result.googleAvailable,
      status: result.googleStatus,
    },
  ];

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    candidates,
    sourceChecks,
    sourceCounts: {
      kapook: result.kapookCount,
      google: result.googleCount,
      total: result.totalCount,
    },
    notice: "วันสำคัญจาก Kapook และรายการเสริมจาก Google จะแสดงบนปฏิทินโดยอัตโนมัติ ไม่ต้องเพิ่มทีละรายการ รายการที่มีชื่อและวันที่ตรงกันจะรวมเป็นรายการเดียว ส่วนวันหยุดราชการยังต้องยืนยันจากประกาศทางราชการแยกต่างหาก",
  }, { headers: { "Cache-Control": "no-store" } });
}
