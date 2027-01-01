type FirebaseLookup = { users?: Array<{ localId: string; email?: string }> };

type ServiceAccountCredentials = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

type DriveAuthMode = "read" | "oauth";

export class DriveError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DriveError";
    this.status = status;
  }
}

let cachedServiceToken = "";
let serviceTokenExpiresAt = 0;

let cachedOAuthToken = "";
let oauthTokenExpiresAt = 0;

let cachedPublicFolderIds: Set<string> | null = null;
let cachedPublicFolderRootKey = "";
let publicFolderIdsExpiresAt = 0;

const PUBLIC_FOLDER_CACHE_TTL_MS = 5 * 60_000;
const DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const TOKEN_REFRESH_SKEW_MS = 60_000;
const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";
const ROOT_FOLDER_NAME = "Y.P. Student Council";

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

const allowedPublicFolderNames = new Set(Object.values(allowedFolders));

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new DriveError(`ยังไม่ได้ตั้งค่าตัวแปร ${name}`, 503);
  return value;
}

function escapeDriveQueryValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function base64UrlEncode(input: Uint8Array | string) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function parsePkcs8Pem(pem: string): ArrayBuffer {
  const normalized = pem.replace(/\\n/g, "\n");
  const base64 = normalized
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, "")
    .replace(/-----END [A-Z0-9 ]+-----/g, "")
    .replace(/\s+/g, "");
  if (!base64) {
    throw new DriveError("Service Account private key format is invalid", 503);
  }
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new DriveError("Service Account private key could not be decoded", 503);
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function parseServiceAccountCredentials(rawJson: string): ServiceAccountCredentials {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new DriveError("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON", 503);
  }
  if (!parsed || typeof parsed !== "object") {
    throw new DriveError("GOOGLE_SERVICE_ACCOUNT_JSON must be a JSON object", 503);
  }
  const candidate = parsed as Record<string, unknown>;
  const clientEmail = typeof candidate.client_email === "string" ? candidate.client_email.trim() : "";
  const privateKey = typeof candidate.private_key === "string" ? candidate.private_key.trim() : "";
  const tokenUri = typeof candidate.token_uri === "string" && candidate.token_uri.startsWith("https://")
    ? candidate.token_uri.trim()
    : DEFAULT_TOKEN_URI;

  if (!clientEmail || !privateKey) {
    throw new DriveError("GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key", 503);
  }
  return { client_email: clientEmail, private_key: privateKey, token_uri: tokenUri };
}

async function createServiceAccountJwt(credentials: ServiceAccountCredentials, scope: string) {
  const now = Math.floor(Date.now() / 1000);
  const tokenUri = credentials.token_uri || DEFAULT_TOKEN_URI;
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: credentials.client_email,
    scope,
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  }));
  const signingInput = `${header}.${claim}`;

  const keyData = parsePkcs8Pem(credentials.private_key);
  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await crypto.subtle.importKey(
      "pkcs8",
      keyData,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
  } catch {
    throw new DriveError("Service Account private key import failed", 503);
  }

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

async function exchangeToken(body: URLSearchParams, providerLabel: string) {
  const response = await fetch(DEFAULT_TOKEN_URI, {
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
    throw new DriveError(
      `${providerLabel} token response was invalid (HTTP ${response.status})`,
      502,
    );
  }

  if (!response.ok || !result.access_token) {
    const code =
      typeof result.error === "string" && /^[a-z0-9_]+$/i.test(result.error)
        ? result.error
        : "unknown";
    throw new DriveError(
      `${providerLabel} token exchange failed (HTTP ${response.status}; ${code})`,
      502,
    );
  }

  return {
    accessToken: result.access_token,
    expiresAt: Date.now() + (result.expires_in || 3600) * 1000,
  };
}

async function getServiceAccountAccessToken() {
  if (cachedServiceToken && Date.now() < serviceTokenExpiresAt - TOKEN_REFRESH_SKEW_MS) {
    return cachedServiceToken;
  }
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawJson) {
    throw new DriveError("ยังไม่ได้ตั้งค่าตัวแปร GOOGLE_SERVICE_ACCOUNT_JSON", 503);
  }
  const credentials = parseServiceAccountCredentials(rawJson);
  const assertion = await createServiceAccountJwt(credentials, DRIVE_READONLY_SCOPE);
  const exchanged = await exchangeToken(
    new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    "Google Service Account",
  );
  cachedServiceToken = exchanged.accessToken;
  serviceTokenExpiresAt = exchanged.expiresAt;
  return cachedServiceToken;
}

async function getOAuthAccessToken() {
  if (cachedOAuthToken && Date.now() < oauthTokenExpiresAt - TOKEN_REFRESH_SKEW_MS) {
    return cachedOAuthToken;
  }
  const exchanged = await exchangeToken(
    new URLSearchParams({
      client_id: requiredEnv("GOOGLE_DRIVE_CLIENT_ID"),
      client_secret: requiredEnv("GOOGLE_DRIVE_CLIENT_SECRET"),
      refresh_token: requiredEnv("GOOGLE_DRIVE_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }),
    "Google OAuth",
  );
  cachedOAuthToken = exchanged.accessToken;
  oauthTokenExpiresAt = exchanged.expiresAt;
  return cachedOAuthToken;
}

async function getAccessToken(mode: DriveAuthMode) {
  if (mode === "read" && process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()) {
    return getServiceAccountAccessToken();
  }
  return getOAuthAccessToken();
}

export async function verifyActiveAdmin(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) throw new DriveError("กรุณาเข้าสู่ระบบผู้ดูแลก่อนดำเนินการ", 401);

  const apiKey = requiredEnv("NEXT_PUBLIC_FIREBASE_API_KEY");
  const projectId = requiredEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  const lookupResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }), cache: "no-store" },
  );
  if (!lookupResponse.ok) throw new DriveError("เซสชันเข้าสู่ระบบไม่ถูกต้องหรือหมดอายุ", 401);
  const lookup = (await lookupResponse.json()) as FirebaseLookup;
  const uid = lookup.users?.[0]?.localId;
  if (!uid) throw new DriveError("ไม่พบบัญชีผู้ใช้", 401);

  const adminResponse = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/adminMembers/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" },
  );
  if (!adminResponse.ok) throw new DriveError("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล หรือไม่สามารถตรวจสอบสิทธิ์ได้", 403);
  const admin = await adminResponse.json() as { fields?: { active?: { booleanValue?: boolean } } };
  if (admin.fields?.active?.booleanValue !== true) throw new DriveError("บัญชีผู้ดูแลนี้ถูกระงับการใช้งาน", 403);
  return { uid, email: lookup.users?.[0]?.email || "" };
}

async function driveRequest(path: string, init: RequestInit = {}, authMode: DriveAuthMode = "read") {
  const token = await getAccessToken(authMode);
  const response = await fetch(`https://www.googleapis.com/drive/v3/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
    cache: "no-store",
  });
  if (!response.ok) {
    // Keep provider diagnostics server-side; never echo raw upstream responses to clients.
    const mappedStatus = response.status === 404 ? 404 : response.status === 429 ? 503 : 502;
    throw new DriveError(`Google Drive request failed (${response.status})`, mappedStatus);
  }
  return response;
}

async function findOrCreateFolder(name: string, parentId: string) {
  const safeName = escapeDriveQueryValue(name);
  const safeParent = escapeDriveQueryValue(parentId);
  const query = `name = '${safeName}' and '${safeParent}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const search = await driveRequest(
    `files?q=${encodeURIComponent(query)}&pageSize=10&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name)`,
    {},
    "oauth",
  );
  const found = (await search.json()) as { files?: Array<{ id: string }> };
  if (found.files?.[0]?.id) return found.files[0].id;

  const created = await driveRequest(
    "files?supportsAllDrives=true&fields=id",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", parents: [parentId] }),
    },
    "oauth",
  );
  const folder = await created.json() as { id: string };
  cachedPublicFolderIds = null;
  publicFolderIdsExpiresAt = 0;
  return folder.id;
}

async function resolveRootFolderId(authMode: DriveAuthMode): Promise<string> {
  const configuredRootId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
  if (configuredRootId) return configuredRootId;

  const query = `name = '${escapeDriveQueryValue(ROOT_FOLDER_NAME)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const search = await driveRequest(
    `files?q=${encodeURIComponent(query)}&pageSize=10&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name)`,
    {},
    authMode,
  );
  const found = (await search.json()) as { files?: Array<{ id: string }> };
  return found.files?.[0]?.id || "";
}

async function findOrCreateRootFolder() {
  const existingId = await resolveRootFolderId("oauth");
  if (existingId) return existingId;

  const created = await driveRequest(
    "files?supportsAllDrives=true&fields=id",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: ROOT_FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
    },
    "oauth",
  );
  const folder = await created.json() as { id: string };
  return folder.id;
}

async function getPublicMediaFolderIds() {
  const rootId = await resolveRootFolderId("read");
  if (!rootId) return new Set<string>();

  if (
    cachedPublicFolderIds
    && cachedPublicFolderRootKey === rootId
    && Date.now() < publicFolderIdsExpiresAt
  ) {
    return cachedPublicFolderIds;
  }

  const safeRoot = escapeDriveQueryValue(rootId);
  const query = `'${safeRoot}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const response = await driveRequest(
    `files?q=${encodeURIComponent(query)}&pageSize=50&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name)`,
    {},
    "read",
  );
  const result = await response.json() as { files?: Array<{ id: string; name?: string }> };
  const folderIds = new Set<string>(
    (result.files || [])
      .filter((folder) => folder.id && folder.name && allowedPublicFolderNames.has(folder.name))
      .map((folder) => folder.id),
  );

  cachedPublicFolderIds = folderIds;
  cachedPublicFolderRootKey = rootId;
  publicFolderIdsExpiresAt = Date.now() + PUBLIC_FOLDER_CACHE_TTL_MS;
  return folderIds;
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
  if (!folderName) throw new DriveError("ไม่พบหมวดจัดเก็บภาพที่กำหนด", 400);
  if (!allowedMimeTypes.includes(file.type)) throw new DriveError("รองรับเฉพาะไฟล์ JPG, PNG, WebP และ GIF", 415);
  if (file.size <= 0 || file.size > maxImageSize) throw new DriveError("ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB", 413);

  // Validate the actual file signature, not only the client-provided MIME type.
  const fileBuffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageSignature(fileBuffer, file.type)) {
    throw new DriveError("ชนิดไฟล์ไม่ตรงกับข้อมูลภาพจริง กรุณาเลือกไฟล์ภาพใหม่", 415);
  }

  // Uploads stay on user OAuth because the current Service Account has 0 personal
  // Drive quota and read-only access to the existing My Drive folder.
  const rootId = await findOrCreateRootFolder();
  const folderId = await findOrCreateFolder(folderName, rootId);
  const token = await getOAuthAccessToken();

  const boundary = `yp-boundary-${crypto.randomUUID()}`;
  const metadata = { name: file.name || `upload-${Date.now()}`, parents: [folderId] };
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${file.type}\r\n\r\n`),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
      body: new Uint8Array(body),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new DriveError(`Google Drive upload failed (${response.status})`, 502);
  return (await response.json()) as { id: string; name: string; mimeType: string; size?: string };
}

export async function getDriveImage(fileId: string) {
  // The public media proxy must expose only images inside the council's
  // explicitly mapped public-media folders, never arbitrary Drive files that
  // happen to be readable by the server's Drive credentials.
  const metadataResponse = await driveRequest(
    `files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,mimeType,name,size,parents`,
    {},
    "read",
  );
  const metadata = await metadataResponse.json() as { mimeType?: string; name?: string; size?: string; parents?: string[] };

  // Check public folder membership BEFORE inspecting MIME type or file size so
  // arbitrary private Drive file IDs cannot be probed via 415/413 status codes.
  const allowedParentIds = await getPublicMediaFolderIds();
  if (!Array.isArray(metadata.parents) || !metadata.parents.some((parentId) => allowedParentIds.has(parentId))) {
    throw new DriveError("Media file is not in a public council folder", 404);
  }

  if (!allowedMimeTypes.includes(metadata.mimeType || "")) {
    throw new DriveError("Unsupported media type", 415);
  }
  const size = Number(metadata.size || 0);
  if (!Number.isFinite(size) || size <= 0 || size > maxImageSize) {
    throw new DriveError("Invalid media size", 413);
  }

  const mediaResponse = await driveRequest(
    `files/${encodeURIComponent(fileId)}?supportsAllDrives=true&alt=media`,
    {},
    "read",
  );
  const bytes = Buffer.from(await mediaResponse.arrayBuffer());
  if (bytes.length !== size || !hasValidImageSignature(bytes, metadata.mimeType!)) {
    throw new DriveError("Media content does not match its declared image type", 502);
  }
  return { body: new Uint8Array(bytes), mimeType: metadata.mimeType!, name: metadata.name || "image" };
}

export async function getPickerAccessToken() {
  // Never expose a Service Account access token to the browser-side Google Picker.
  return getOAuthAccessToken();
}
