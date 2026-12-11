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
  const currentYear = thailandCalendarYear();
  // Keep the previous calendar coverage: last year through the next four years.
  const years = Array.from({ length: 6 }, (_, index) => currentYear - 1 + index);
  const result = await loadCalendarSources(years);

  return NextResponse.json(
    {
      holidays: result.holidays,
      sourceAvailable: result.kapookAvailable || result.googleAvailable,
      sources: {
        kapook: {
          available: result.kapookAvailable,
          imported: result.kapookCount,
          years: result.kapookYearsAvailable,
        },
        google: {
          available: result.googleAvailable,
          imported: result.googleCount,
        },
        mergedCount: result.totalCount,
      },
    },
    { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } }
  );
}
