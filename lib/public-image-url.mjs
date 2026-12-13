const DRIVE_HOSTS = new Set(["drive.google.com", "drive.usercontent.google.com"]);
const FILE_ID_PATTERN = /^[A-Za-z0-9_-]{10,}$/;

/**
 * Normalize Google Drive share URLs to the server media proxy. Other HTTPS
 * image URLs and same-origin media URLs remain usable; unsupported schemes
 * and Drive preview pages without a file id are rejected.
 * @param {unknown} value
 * @param {string} [baseURI]
 * @returns {string | undefined}
 */
export function resolvePublicImageUrl(value, baseURI = "https://scyp.invalid/") {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    const base = new URL(baseURI, "https://scyp.invalid/");
    const url = new URL(value.trim(), base);
    if (url.protocol !== "https:" && url.origin !== base.origin) return undefined;

    if (DRIVE_HOSTS.has(url.hostname)) {
      const pathId = url.pathname.match(/\/(?:file\/d|d)\/([A-Za-z0-9_-]{10,})(?:\/|$)/)?.[1];
      const queryId = url.searchParams.get("id");
      const fileId = pathId || queryId;
      return fileId && FILE_ID_PATTERN.test(fileId) ? `/api/media/${encodeURIComponent(fileId)}` : undefined;
    }

    if (url.origin === base.origin && url.pathname.startsWith("/api/media/")) {
      const fileId = url.pathname.slice("/api/media/".length).split("/")[0];
      return FILE_ID_PATTERN.test(fileId) ? `${url.pathname}${url.search}` : undefined;
    }

    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
