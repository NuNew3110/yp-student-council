import { NextResponse } from "next/server";

export const revalidate = 21600;

type CalendarDay = { date: string; title: string };

function unescapeIcs(value: string) {
  return value.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

function parseIcsDate(value: string) {
  const match = value.match(/^(\\d{4})(\\d{2})(\\d{2})/);
  return match ? match[1] + "-" + match[2] + "-" + match[3] : "";
}

function annualDays(year: number): CalendarDay[] {
  const fixed: [string, string][] = [
    ["01-01", "วันขึ้นปีใหม่"], ["01-16", "วันครูแห่งชาติ"], ["02-14", "วันวาเลนไทน์"],
    ["03-08", "วันสตรีสากล"], ["04-01", "วันโกหก (April Fools’ Day)"],
    ["04-22", "วันคุ้มครองโลก"], ["04-23", "วันหนังสือโลก"],
    ["05-01", "วันแรงงานแห่งชาติ"], ["06-05", "วันสิ่งแวดล้อมโลก"],
    ["08-12", "วันแม่แห่งชาติ"], ["10-31", "วันฮาโลวีน"],
    ["12-05", "วันพ่อแห่งชาติ"], ["12-10", "วันรัฐธรรมนูญ"],
    ["12-25", "วันคริสต์มาส"], ["12-31", "วันสิ้นปี"],
  ];
  const days: CalendarDay[] = fixed.map(([md, title]) => ({ date: year + "-" + md, title }));

  // Thailand's National Children's Day: the second Saturday of January.
  const janFirstWeekday = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const firstSaturday = 1 + ((6 - janFirstWeekday + 7) % 7);
  const childrenDay = firstSaturday + 7;
  days.push({ date: year + "-01-" + String(childrenDay).padStart(2, "0"), title: "วันเด็กแห่งชาติ" });
  return days;
}

export async function GET() {
  const currentYear = new Date().getUTCFullYear();
  const specialDays = Array.from({ length: 6 }, (_, index) => annualDays(currentYear - 1 + index)).flat();
  let publicHolidays: CalendarDay[] = [];
  let sourceAvailable = false;

  try {
    const response = await fetch(
      "https://calendar.google.com/calendar/ical/th.th%23holiday%40group.v.calendar.google.com/public/basic.ics",
      { next: { revalidate: 21600 }, headers: { Accept: "text/calendar" } }
    );
    if (response.ok) {
      const raw = (await response.text()).replace(/\\r?\\n[ \\t]/g, "");
      for (const block of raw.split("BEGIN:VEVENT").slice(1)) {
        const event = block.split("END:VEVENT")[0] || "";
        const dateLine = event.match(/^DTSTART(?:;[^:]*)?:(.+)$/m);
        const titleLine = event.match(/^SUMMARY(?:;[^:]*)?:(.*)$/m);
        if (!dateLine || !titleLine) continue;
        const date = parseIcsDate(dateLine[1].trim());
        const title = unescapeIcs(titleLine[1].trim());
        if (date && title) publicHolidays.push({ date, title });
      }
      sourceAvailable = true;
    }
  } catch {
    // Curated annual observances remain available if the external feed is offline.
  }

  const unique = new Map<string, CalendarDay>();
  [...publicHolidays, ...specialDays].forEach((day) => {
    const key = day.date + "|" + day.title;
    unique.set(key, day);
  });

  return NextResponse.json(
    { holidays: Array.from(unique.values()).sort((a, b) => a.date.localeCompare(b.date)), sourceAvailable },
    { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } }
  );
}
