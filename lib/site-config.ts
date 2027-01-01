/**
 * Centralized site configuration so a future custom domain only needs one
 * environment variable update (NEXT_PUBLIC_SITE_URL).
 */
export const SITE_NAME = "SCYP STUDENT COUNCIL";
export const SITE_TITLE = "SCYP STUDENT COUNCIL | สภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์";
export const SITE_DESCRIPTION =
  "ศูนย์กลางข่าวสาร กิจกรรม นโยบาย ผลงาน และช่องทางการมีส่วนร่วมของสภานักเรียนโรงเรียนย่านตาขาวรัฐชนูปถัมภ์";

const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

function normalizeBaseUrl(value?: string): string {
  if (!value) return "http://localhost:3000";
  const withoutTrailingSlash = value.replace(/\/+$/, "");
  try {
    const parsed = new URL(withoutTrailingSlash);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Fall back to localhost when NEXT_PUBLIC_SITE_URL is unset or invalid.
  }
  return "http://localhost:3000";
}

export const SITE_URL = normalizeBaseUrl(rawSiteUrl);
