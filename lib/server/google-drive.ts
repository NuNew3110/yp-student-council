type FirebaseLookup = { users?: Array<{ localId: string; email?: string }> };

let cachedAccessToken = "";
let tokenExpiresAt = 0;

const allowedFolders: Record<string, string> = {
  branding: "01 - Branding",
  announcements: "02 - Announcements",
  activities: "06 - Activities",
  organization: "03 - Organization",
  projects: "04 - Projects",
  albums: "05 - Gallery",
  tab: "05 - Gallery",
  achievements: "07 - Achievements",
  policies: "08 - Policies",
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
  if (cachedAccessToken && Date.now() < tokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }

  const body = new URLSearchParams({
    client_id: requiredEnv("GOOGLE_DRIVE_CLIENT_ID"),
    client_secret: requiredEnv("GOOGLE_DRIVE_CLIENT_SECRET"),
    refresh_token: requiredEnv("GOOGLE_DRIVE_REFRESH_TOKEN"),
    grant_type: "refresh_token",
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  let result: {
  access_token?: string;
  expires_in?: number;
  error?: unknown;
};

try {
  result = await response.json() as typeof result;
} catch {
  throw new Error(
    "Google OAuth token response was invalid (HTTP " + response.status + ")",
  );
}

if (!response.ok || !result.access_token) {
  const code =
    typeof result.error === "string" && /^[a-z_]+$/.test(result.error)
      ? result.error
      : "unknown";

  throw new Error(
    "Google OAuth token exchange failed (HTTP " + response.status + "; " + code + ")",
  );
}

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
    // Keep provider diagnostics server-side; never echo raw upstream responses to clients.
    throw new Error(`Google Drive request failed (${response.status})`);
  }
  return response;
}

async function findOrCreateFolder(name: string, parentId: string) {
  const query = `name = '${name.replace(/\\\\/g, "\\\\\\\\").replace(/'/g, "\\\\'")}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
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
  const configuredRootId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
  if (configuredRootId) return configuredRootId;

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

async function findExistingFolderId(name: string, parentId: string) {
  const query = `name = '${name.replace(/\\\\/g, "\\\\\\\\").replace(/'/g, "\\\\'")}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const response = await driveRequest(`files?q=${encodeURIComponent(query)}&pageSize=10&fields=files(id)`);
  const result = await response.json() as { files?: Array<{ id: string }> };
  return result.files?.[0]?.id || "";
}

async function getPublicMediaFolderIds() {
  const rootName = "Y.P. Student Council";
  const query = `name = '${rootName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const response = await driveRequest(`files?q=${encodeURIComponent(query)}&pageSize=10&fields=files(id)`);
  const result = await response.json() as { files?: Array<{ id: string }> };
  const rootId = result.files?.[0]?.id;
  if (!rootId) return new Set<string>();

  const folderIds = await Promise.all(
    Array.from(new Set(Object.values(allowedFolders))).map((name) => findExistingFolderId(name, rootId)),
  );
  return new Set(folderIds.filter(Boolean));
}

const maxImageSize = 10 * 1024 * 1024;
const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function hasValidImageSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === "image/png") {
    return bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value);
  }
  if (mimeType === "image/gif") {
    return bytes.length >= 6 && new TextDecoder().decode(bytes.slice(0, 6)).match(/^GIF8[79]a$/) !== null;
  }
  if (mimeType === "image/webp") {
    return bytes.length >= 12
      && new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF"
      && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}

export async function uploadImage(file: File, folderKey: string) {
  const folderName = allowedFolders[folderKey];
  if (!folderName) throw new Error("ไม่พบหมวดจัดเก็บภาพที่กำหนด");
  if (!allowedMimeTypes.includes(file.type)) throw new Error("รองรับเฉพาะไฟล์ JPG, PNG, WebP และ GIF");
  if (file.size <= 0 || file.size > maxImageSize) throw new Error("ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB");

  // Validate the actual file signature, not only the client-provided MIME type.
  const fileBuffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageSignature(fileBuffer, file.type)) {
    throw new Error("ชนิดไฟล์ไม่ตรงกับข้อมูลภาพจริง กรุณาเลือกไฟล์ภาพใหม่");
  }

  const rootId = await findOrCreateRootFolder();
  const folderId = await findOrCreateFolder(folderName, rootId);
  const token = await getAccessToken();

  const boundary = `yp-boundary-${crypto.randomUUID()}`;
  const metadata = { name: file.name || `upload-${Date.now()}`, parents: [folderId] };
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${file.type}\r\n\r\n`),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
      body: new Uint8Array(body),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error(`Google Drive upload failed (${response.status})`);
  return (await response.json()) as { id: string; name: string; mimeType: string; size?: string };
}

export async function getDriveImage(fileId: string) {
  // The public media proxy must expose only images inside the council's
  // explicitly mapped public-media folders, never arbitrary Drive files that
  // happen to be readable by the server's OAuth account.
  const metadataResponse = await driveRequest(`files/${encodeURIComponent(fileId)}?fields=id,mimeType,name,size,parents`);
  const metadata = await metadataResponse.json() as { mimeType?: string; name?: string; size?: string; parents?: string[] };
  if (!allowedMimeTypes.includes(metadata.mimeType || "")) {
    throw new Error("Unsupported media type");
  }
  const size = Number(metadata.size || 0);
  if (!Number.isFinite(size) || size <= 0 || size > maxImageSize) {
    throw new Error("Invalid media size");
  }

  const allowedParentIds = await getPublicMediaFolderIds();
  if (!Array.isArray(metadata.parents) || !metadata.parents.some((parentId) => allowedParentIds.has(parentId))) {
    throw new Error("Media file is not in a public council folder");
  }

  const mediaResponse = await driveRequest(`files/${encodeURIComponent(fileId)}?alt=media`);
  const bytes = Buffer.from(await mediaResponse.arrayBuffer());
  if (bytes.length !== size || !hasValidImageSignature(bytes, metadata.mimeType!)) {
    throw new Error("Media content does not match its declared image type");
  }
  return { body: new Uint8Array(bytes), mimeType: metadata.mimeType!, name: metadata.name || "image" };
}

export async function getPickerAccessToken() {
  return getAccessToken();
}
