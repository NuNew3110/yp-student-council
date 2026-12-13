type FirebaseLookup = { users?: Array<{ localId: string; email?: string }> };

let cachedAccessToken = "";
let tokenExpiresAt = 0;
let accessTokenRequest: Promise<string> | null = null;

const allowedFolders: Record<string, string> = {
  branding: "01 - Branding",
  announcements: "02 - Announcements",
  activities: "06 - Activities",
  organization: "03 - Organization",
  projects: "04 - Projects",
  albums: "05 - Gallery",
  tab: "05 - Gallery",
  achievements: "07 - Achievements",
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

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && Date.now() < tokenExpiresAt - 60_000) return cachedAccessToken;

  // Reuse one refresh request when metadata and image bytes are requested together.
  if (!accessTokenRequest) {
    const pending = (async () => {
      const body = new URLSearchParams({
        client_id: requiredEnv("GOOGLE_DRIVE_CLIENT_ID"),
        client_secret: requiredEnv("GOOGLE_DRIVE_CLIENT_SECRET"),
        refresh_token: requiredEnv("GOOGLE_DRIVE_REFRESH_TOKEN"),
        grant_type: "refresh_token",
      });
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store",
      });
      const result = await response.json() as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
      if (!response.ok || !result.access_token) {
        const reason = result.error_description || result.error || "เชื่อมต่อ Google Drive ไม่สำเร็จ";
        throw new Error(`Google OAuth token refresh failed: ${reason}`);
      }
      cachedAccessToken = result.access_token;
      tokenExpiresAt = Date.now() + (result.expires_in || 3600) * 1000;
      return cachedAccessToken;
    })();
    accessTokenRequest = pending;
  }

  const pending = accessTokenRequest;
  try {
    return await pending;
  } finally {
    if (accessTokenRequest === pending) accessTokenRequest = null;
  }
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

const maxImageSize = 10 * 1024 * 1024;
const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function uploadImage(file: File, folderKey: string) {
  const folderName = allowedFolders[folderKey];
  if (!folderName) throw new Error("ไม่พบหมวดจัดเก็บภาพที่กำหนด");
  if (!allowedMimeTypes.includes(file.type)) {
    throw new Error("รองรับเฉพาะไฟล์ JPG, PNG, WebP และ GIF");
  }
  if (file.size > maxImageSize) {
    throw new Error("ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB");
  }

  const rootId = await findOrCreateRootFolder();
  const folderId = await findOrCreateFolder(folderName, rootId);
  const token = await getAccessToken();

  const boundary = `yp-boundary-${crypto.randomUUID()}`;
  const metadata = {
    name: file.name || `upload-${Date.now()}`,
    parents: [folderId],
  };
  const fileBuffer = Buffer.from(await file.arrayBuffer());

  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: ${file.type}\r\n\r\n`,
    ),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: new Uint8Array(body),
      cache: "no-store",
    },
  );

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Drive ตอบกลับไม่สำเร็จ (${response.status}): ${detail.slice(0, 500)}`);
  }

  return (await response.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
  };
}

export async function getDriveImage(fileId: string) {
  const imageTimeout = AbortSignal.timeout(15_000);
  const [metadataResponse, mediaResponse] = await Promise.all([
    driveRequest(`files/${encodeURIComponent(fileId)}?fields=id,mimeType,name`, { signal: imageTimeout }),
    driveRequest(`files/${encodeURIComponent(fileId)}?alt=media`, { signal: imageTimeout }),
  ]);
  const metadata = await metadataResponse.json() as { mimeType?: string; name?: string };
  const mimeType = metadata.mimeType || "";
  if (!allowedMimeTypes.includes(mimeType)) {
    await mediaResponse.body?.cancel();
    throw new Error(`ไฟล์ใน Google Drive ไม่ใช่รูปภาพที่รองรับ (${mimeType || "ไม่ทราบชนิดไฟล์"})`);
  }
  return { body: mediaResponse.body, mimeType, name: metadata.name || "image" };
}
