export type CalendarSource = "kapook" | "google";

export type CalendarHoliday = {
  date: string;
  title: string;
  sources: CalendarSource[];
};

type SourceResult = {
  items: CalendarHoliday[];
  available: boolean;
  status: number | null;
};

const THAI_MONTHS: Record<string, string> = {
  "มกราคม": "01", "กุมภาพันธ์": "02", "มีนาคม": "03", "เมษายน": "04",
  "พฤษภาคม": "05", "มิถุนายน": "06", "กรกฎาคม": "07", "สิงหาคม": "08",
  "กันยายน": "09", "ตุลาคม": "10", "พฤศจิกายน": "11", "ธันวาคม": "12",
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ",
  ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“",
};

function decodeHtml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code[0] === "#") {
      const hex = code[1]?.toLowerCase() === "x";
      const number = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      try {
        return Number.isFinite(number) ? String.fromCodePoint(number) : entity;
      } catch {
        return entity;
      }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
  });
}

function textFromHtml(value: string): string {
  return decodeHtml(
    value
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(?:p|div|span|a|li)>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  ).replace(/\s+/g, " ").trim();
}

function isAllowedCalendarLabel(value: string): boolean {
  // Keep calendar entries as neutral observances; omit labels that point directly to restricted intoxicants or drugs.
  return !/(กัญชา|กัญชง|ไวน์|เบียร์|สุรา|แอลกอฮอล์|เครื่องดื่มมึนเมา)/i.test(value);
}

function normalizeTitle(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("th-TH").replace(/[^ก-๙a-z0-9]/gi, "");
}

function dateFromText(value: string): { date: string; matched: string } | null {
  const match = value.match(/(\d{1,2})\s*(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s*(25\d{2})/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = THAI_MONTHS[match[2]];
  const buddhistYear = Number(match[3]);
  const gregorianYear = buddhistYear - 543;
  const maxDay = new Date(Date.UTC(gregorianYear, Number(month), 0)).getUTCDate();
  if (!month || day < 1 || day > maxDay) return null;

  return {
    date: String(gregorianYear).padStart(4, "0") + "-" + month + "-" + String(day).padStart(2, "0"),
    matched: match[0],
  };
}

function parseKapookItem(block: string): CalendarHoliday[] {
  const plain = textFromHtml(block);
  const parsedDate = dateFromText(plain);
  if (!parsedDate) return [];

  const anchors = Array.from(block.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi))
    .map((match) => textFromHtml(match[1]))
    .filter((title) => title && !dateFromText(title) && isAllowedCalendarLabel(title));

  const titles = anchors.length
    ? anchors
    : [plain.replace(parsedDate.matched, " ").replace(/[|/·•]/g, " ").replace(/\s+/g, " ").trim()];

  return titles
    .filter((title) => Boolean(title) && isAllowedCalendarLabel(title))
    .map((title) => ({ date: parsedDate.date, title, sources: ["kapook"] as CalendarSource[] }));
}

export function parseKapookCalendar(html: string): CalendarHoliday[] {
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, " ");
  const listItems = Array.from(cleaned.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)).map((match) => match[1]);
  const unique = new Map<string, CalendarHoliday>();

  if (listItems.length > 0) {
    for (const block of listItems) {
      for (const item of parseKapookItem(block)) {
        const key = item.date + "|" + normalizeTitle(item.title);
        if (!normalizeTitle(item.title)) continue;
        if (!unique.has(key)) unique.set(key, item);
      }
    }
  } else {
    // Fallback for a future Kapook markup change where the calendar is no longer a list.
    const plain = textFromHtml(cleaned);
    const datePattern = /(\d{1,2}\s*(?:มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s*25\d{2})/g;
    const matches = Array.from(plain.matchAll(datePattern));
    matches.forEach((match, index) => {
      const startAt = match.index ?? 0;
      const endAt = matches[index + 1]?.index ?? plain.length;
      const segment = plain.slice(startAt, endAt);
      const parsedDate = dateFromText(segment);
      if (!parsedDate) return;
      const titleText = segment.replace(parsedDate.matched, "").replace(/[|/·•]/g, " / ").trim();
      titleText.split(/\s+\/\s+/).map((title) => title.trim()).filter(Boolean).forEach((title) => {
        if (!isAllowedCalendarLabel(title)) return;
        const item = { date: parsedDate.date, title, sources: ["kapook"] as CalendarSource[] };
        const key = item.date + "|" + normalizeTitle(item.title);
        if (normalizeTitle(item.title) && !unique.has(key)) unique.set(key, item);
      });
    });
  }

  return Array.from(unique.values());
}
function unescapeIcs(value: string): string {
  return value.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\").trim();
}

function parseGoogleIcs(raw: string): CalendarHoliday[] {
  const unfolded = raw.replace(/\r?\n[ \t]/g, "");
  const rows: CalendarHoliday[] = [];

  for (const block of unfolded.split(/BEGIN:VEVENT/i).slice(1)) {
    const event = block.split(/END:VEVENT/i)[0] || "";
    const dateValue = event.match(/^DTSTART(?:;[^:]*)?:(.+)$/im)?.[1]?.trim();
    const titleValue = event.match(/^SUMMARY(?:;[^:]*)?:(.*)$/im)?.[1];
    const dateMatch = dateValue?.match(/^(\d{4})(\d{2})(\d{2})/);
    const title = titleValue ? unescapeIcs(titleValue) : "";
    if (!dateMatch || !title || !isAllowedCalendarLabel(title)) continue;

    rows.push({
      date: dateMatch[1] + "-" + dateMatch[2] + "-" + dateMatch[3],
      title,
      sources: ["google"],
    });
  }

  return rows;
}

function mergeSources(groups: CalendarHoliday[][]): CalendarHoliday[] {
  const unique = new Map<string, CalendarHoliday>();
  for (const item of groups.flat()) {
    const key = item.date + "|" + normalizeTitle(item.title);
    const existing = unique.get(key);
    if (!existing) {
      unique.set(key, { ...item, sources: [...item.sources] });
      continue;
    }
    existing.sources = Array.from(new Set([...existing.sources, ...item.sources]));
  }
  return Array.from(unique.values()).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "th"));
}

async function fetchKapookYear(year: number): Promise<SourceResult> {
  const url = "https://calendar.kapook.com/" + (year + 543) + "/important";
  try {
    const response = await fetch(url, {
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (compatible; YPStudentCouncilCalendar/1.0)" },
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return { items: [], available: false, status: response.status };
    const html = await response.text();
    const items = parseKapookCalendar(html);
    return { items, available: items.length > 0, status: response.status };
  } catch {
    return { items: [], available: false, status: null };
  }
}

async function fetchGoogleCalendar(): Promise<SourceResult> {
  const url = "https://calendar.google.com/calendar/ical/th.th%23holiday%40group.v.calendar.google.com/public/basic.ics";
  try {
    const response = await fetch(url, {
      headers: { Accept: "text/calendar" },
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return { items: [], available: false, status: response.status };
    const items = parseGoogleIcs(await response.text());
    return { items, available: items.length > 0, status: response.status };
  } catch {
    return { items: [], available: false, status: null };
  }
}

export async function loadCalendarSources(years: number[]) {
  const [kapookResults, googleResult] = await Promise.all([
    Promise.all(years.map(fetchKapookYear)),
    fetchGoogleCalendar(),
  ]);
  const kapookItems = kapookResults.flatMap((result) => result.items);
  const googleItems = googleResult.items;
  const holidays = mergeSources([kapookItems, googleItems]);

  return {
    holidays,
    kapookCount: kapookItems.length,
    googleCount: googleItems.length,
    totalCount: holidays.length,
    kapookAvailable: kapookResults.some((result) => result.available),
    googleAvailable: googleResult.available,
    kapookYearsAvailable: years.filter((_, index) => kapookResults[index]?.available),
    googleStatus: googleResult.status,
  };
}
