import "server-only";

type FirebaseLookup = { users?: Array<{ localId: string; email?: string }> };

let cachedAccessToken = "";
let tokenExpiresAt = 0;

const allowedFolders: Record<string, string> = {
  branding: "01 - Branding",
  announcements: "02 - Announcements",
  organization: "03 - Organization",
  projects: "04 - Projects",
  tab: "05 - Gallery",
};

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`ยังไม่ได้ตั้งค่าตัวแปร ${name}`);
  return value;
}

export async function verifyActiveAdmin(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) throw new Error("กรุณาเข้าสู่ระบบผู้ดูแลก่อนดำเนินการ");

  const apiKey = requiredEnv("NEXT_PUBLIC_FIREBASE_API_KEY");
  const projectId = requiredEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  const lookupResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }), cache: "no-store" },
  );
  if (!lookupResponse.ok) throw new Error("เซสชันเข้าสู่ระบบไม่ถูกต้องหรือหมดอายุ");
  const lookup = (await lookupResponse.json()) as FirebaseLookup;
  const uid = lookup.users?.[0]?.localId;
  if (!uid) throw new Error("ไม่พบบัญชีผู้ใช้");

  const adminResponse = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/adminMembers/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" },
  );
  if (!adminResponse.ok) throw new Error("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล หรือไม่สามารถตรวจสอบสิทธิ์ได้");
  const admin = await adminResponse.json() as { fields?: { active?: { booleanValue?: boolean } } };
  if (admin.fields?.active?.booleanValue !== true) throw new Error("บัญชีผู้ดูแลนี้ถูกระงับการใช้งาน");
  return { uid, email: lookup.users?.[0]?.email || "" };
}

async function getAccessToken() {
  if (cachedAccessToken && Date.now() < tokenExpiresAt - 60_000) return cachedAccessToken;
  const body = new URLSearchParams({
    client_id: requiredEnv("GOOGLE_DRIVE_CLIENT_ID"),
    client_secret: requiredEnv("GOOGLE_DRIVE_CLIENT_SECRET"),
    refresh_token: requiredEnv("GOOGLE_DRIVE_REFRESH_TOKEN"),
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store",
  });
  const result = await response.json() as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !result.access_token) throw new Error(result.error_description || "เชื่อมต่อ Google Drive ไม่สำเร็จ");
  cachedAccessToken = result.access_token;
  tokenExpiresAt = Date.now() + (result.expires_in || 3600) * 1000;
  return cachedAccessToken;
}

async function driveRequest(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const response = await fetch(`https://www.googleapis.com/drive/v3/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Drive ตอบกลับไม่สำเร็จ (${response.status}): ${detail.slice(0, 500)}`);
  }
  return response;
}

async function findOrCreateFolder(name: string, parentId: string) {
  const query = `name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const search = await driveRequest(`files?q=${encodeURIComponent(query)}&pageSize=10&fields=files(id,name)`);
  const found = (await search.json()) as { files?: Array<{ id: string }> };
  if (found.files?.[0]?.id) return found.files[0].id;

  const created = await driveRequest("files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", parents: [parentId] }),
  });
  const folder = await created.json() as { id: string };
  return folder.id;
}

async function findOrCreateRootFolder() {
  const rootName = "Y.P. Student Council";
  const query = `name = '${rootName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const search = await driveRequest(`files?q=${encodeURIComponent(query)}&pageSize=10&fields=files(id,name)`);
  const found = (await search.json()) as { files?: Array<{ id: string }> };
  if (found.files?.[0]?.id) return found.files[0].id;

  const created = await driveRequest("files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: rootName, mimeType: "application/vnd.google-apps.folder" }),
  });
  const folder = await created.json() as { id: string };
  return folder.id;
}

export async function uploadImage(file: File, folderKey: string) {
  const folderName = allowedFolders[folderKey];
  if (!folderName) throw new Error("ไม่พบหมวดจัดเก็บภาพที่กำหนด");
  const rootFolderId = await findOrCreateRootFolder();
  const folderId = await findOrCreateFolder(folderName, rootFolderId);
  const boundary = `ypcouncil_${crypto.randomUUID().replace(/-/g, "")}`;
  const metadata = { name: `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`, mimeType: file.type, parents: [folderId] };
  const prefix = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${file.type}\r\n\r\n`;
  const suffix = `\r\n--${boundary}--`;
  const bytes = await file.arrayBuffer();
  const body = new Blob([prefix, bytes, suffix]);
  const response = await driveRequest("files?uploadType=multipart&fields=id,name,mimeType,size", {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  return await response.json() as { id: string; name: string; mimeType: string; size?: string };
}

export async function getDriveImage(fileId: string) {
  const metadataResponse = await driveRequest(`files/${encodeURIComponent(fileId)}?fields=id,mimeType,name`);
  const metadata = await metadataResponse.json() as { mimeType?: string; name?: string };
  const mediaResponse = await driveRequest(`files/${encodeURIComponent(fileId)}?alt=media`);
  return { body: mediaResponse.body, mimeType: metadata.mimeType || "application/octet-stream", name: metadata.name || "image" };
}
