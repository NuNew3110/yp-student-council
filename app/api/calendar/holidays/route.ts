import { NextResponse } from "next/server";

export const revalidate = 21600;

function unescapeIcs(value: string) {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function parseIcsDate(value: string) {
  const match = value.match(/^(\\d{4})(\\d{2})(\\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
}

export async function GET() {
  try {
    const response = await fetch(
      "https://calendar.google.com/calendar/ical/th.th%23holiday%40group.v.calendar.google.com/public/basic.ics",
      { next: { revalidate: 21600 }, headers: { Accept: "text/calendar" } }
    );
    if (!response.ok) {
      return NextResponse.json({ holidays: [], sourceAvailable: false }, {
        headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
      });
    }

    const raw = (await response.text()).replace(/\\r?\\n[ \\t]/g, "");
    const holidays: { date: string; title: string }[] = [];
    for (const block of raw.split("BEGIN:VEVENT").slice(1)) {
      const event = block.split("END:VEVENT")[0] || "";
      const dateLine = event.match(/^DTSTART(?:;[^:]*)?:(.+)$/m);
      const titleLine = event.match(/^SUMMARY(?:;[^:]*)?:(.*)$/m);
      if (!dateLine || !titleLine) continue;
      const date = parseIcsDate(dateLine[1].trim());
      const title = unescapeIcs(titleLine[1].trim());
      if (date && title) holidays.push({ date, title });
    }

    return NextResponse.json(
      { holidays, sourceAvailable: true, source: "Google Calendar — Thai holidays" },
      { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } }
    );
  } catch {
    return NextResponse.json(
      { holidays: [], sourceAvailable: false },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } }
    );
  }
}
