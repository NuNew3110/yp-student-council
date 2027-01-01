type FirebaseLookup = { users?: Array<{ localId: string; email?: string }> };

type ServiceAccountCredentials = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

type DriveAuthMode = "read" | "write" | "oauth";

type UploadMode = "auto" | "service_account" | "oauth";

type RootFolderInfo = {
  id: string;
  driveId: string;
  canAddChildren: boolean;
  isSharedDrive: boolean;
};

type CachedToken = {
  accessToken: string;
  expiresAt: number;
};

export class DriveError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "DriveError";
    this.status = status;
    this.code = code;
  }
}

const serviceTokenCache = new Map<string, CachedToken>();
let cachedOAuthToken: CachedToken | null = null;

let cachedPublicFolderIds: Set<string> | null = null;
let cachedPublicFolderRootKey = "";
let publicFolderIdsExpiresAt = 0;

const PUBLIC_FOLDER_CACHE_TTL_MS = 5 * 60_000;
const DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const DRIVE_SHARED_WRITE_SCOPE = "https://www.googleapis.com/auth/drive";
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
const maxImageSize = 10 * 1024 * 1024;
const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function __resetDriveCachesForTests() {
  serviceTokenCache.clear();
  cachedOAuthToken = null;
  cachedPublicFolderIds = null;
  cachedPublicFolderRootKey = "";
  publicFolderIdsExpiresAt = 0;
}

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new DriveError(`ยังไม่ได้ตั้งค่าตัวแปร ${name}`, 503, "missing_env");
  return value;
}

function hasServiceAccountConfig() {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim());
}

function hasOAuthConfig() {
  return Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID?.trim()
    && process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim()
    && process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim(),
  );
}

function getConfiguredSharedDriveId() {
  return process.env.GOOGLE_DRIVE_SHARED_DRIVE_ID?.trim() || "";
}

function getConfiguredRootFolderId() {
  return process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim() || "";
}

function getUploadMode(): UploadMode {
  const raw = process.env.GOOGLE_DRIVE_UPLOAD_MODE?.trim().toLowerCase() || "auto";
  if (raw === "service_account" || raw === "oauth" || raw === "auto") return raw;
  throw new DriveError(
    "GOOGLE_DRIVE_UPLOAD_MODE must be one of: auto, service_account, oauth",
    503,
    "invalid_upload_mode",
  );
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
    throw new DriveError("Service Account private key format is invalid", 503, "invalid_private_key");
  }
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new DriveError("Service Account private key could not be decoded", 503, "invalid_private_key");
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
    throw new DriveError("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON", 503, "invalid_service_account_json");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new DriveError("GOOGLE_SERVICE_ACCOUNT_JSON must be a JSON object", 503, "invalid_service_account_json");
  }
  const candidate = parsed as Record<string, unknown>;
  const clientEmail = typeof candidate.client_email === "string" ? candidate.client_email.trim() : "";
  const privateKey = typeof candidate.private_key === "string" ? candidate.private_key.trim() : "";
  const tokenUri = typeof candidate.token_uri === "string" && candidate.token_uri.startsWith("https://")
    ? candidate.token_uri.trim()
    : DEFAULT_TOKEN_URI;

  if (!clientEmail || !privateKey) {
    throw new DriveError(
      "GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key",
      503,
      "invalid_service_account_json",
    );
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
    throw new DriveError("Service Account private key import failed", 503, "invalid_private_key");
  }

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

async function exchangeToken(body: URLSearchParams, providerLabel: string): Promise<CachedToken> {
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
      "invalid_token_response",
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
      code,
    );
  }

  return {
    accessToken: result.access_token,
    expiresAt: Date.now() + (result.expires_in || 3600) * 1000,
  };
}

async function getServiceAccountAccessToken(scope: string) {
  const cached = serviceTokenCache.get(scope);
  if (cached && Date.now() < cached.expiresAt - TOKEN_REFRESH_SKEW_MS) {
    return cached.accessToken;
  }
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawJson) {
    throw new DriveError(
      "ยังไม่ได้ตั้งค่าตัวแปร GOOGLE_SERVICE_ACCOUNT_JSON",
      503,
      "missing_service_account",
    );
  }
  const credentials = parseServiceAccountCredentials(rawJson);
  const assertion = await createServiceAccountJwt(credentials, scope);
  const exchanged = await exchangeToken(
    new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    "Google Service Account",
  );
  serviceTokenCache.set(scope, exchanged);
  return exchanged.accessToken;
}

async function getOAuthAccessToken() {
  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAt - TOKEN_REFRESH_SKEW_MS) {
    return cachedOAuthToken.accessToken;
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
  cachedOAuthToken = exchanged;
  return exchanged.accessToken;
}

async function getAccessToken(mode: DriveAuthMode) {
  if (mode === "read" && (getConfiguredSharedDriveId() || hasServiceAccountConfig())) {
    return getServiceAccountAccessToken(DRIVE_READONLY_SCOPE);
  }
  if (mode === "write") {
    return getServiceAccountAccessToken(DRIVE_SHARED_WRITE_SCOPE);
  }
  return getOAuthAccessToken();
}

export async function verifyActiveAdmin(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) throw new DriveError("กรุณาเข้าสู่ระบบผู้ดูแลก่อนดำเนินการ", 401, "unauthenticated");

  const apiKey = requiredEnv("NEXT_PUBLIC_FIREBASE_API_KEY");
  const projectId = requiredEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  const lookupResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }), cache: "no-store" },
  );
  if (!lookupResponse.ok) throw new DriveError("เซสชันเข้าสู่ระบบไม่ถูกต้องหรือหมดอายุ", 401, "invalid_session");
  const lookup = (await lookupResponse.json()) as FirebaseLookup;
  const uid = lookup.users?.[0]?.localId;
  if (!uid) throw new DriveError("ไม่พบบัญชีผู้ใช้", 401, "invalid_session");

  const adminResponse = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/adminMembers/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" },
  );
  if (!adminResponse.ok) throw new DriveError("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล หรือไม่สามารถตรวจสอบสิทธิ์ได้", 403, "forbidden");
  const admin = await adminResponse.json() as { fields?: { active?: { booleanValue?: boolean } } };
  if (admin.fields?.active?.booleanValue !== true) {
    throw new DriveError("บัญชีผู้ดูแลนี้ถูกระงับการใช้งาน", 403, "forbidden");
  }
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
    const mappedStatus =
      response.status === 404
        ? 404
        : response.status === 403
          ? 403
          : response.status === 429
            ? 503
            : 502;
    throw new DriveError(`Google Drive request failed (${response.status})`, mappedStatus, `drive_http_${response.status}`);
  }
  return response;
}

function buildDriveListParams(driveId: string) {
  const base = "supportsAllDrives=true&includeItemsFromAllDrives=true";
  return driveId ? `${base}&corpora=drive&driveId=${encodeURIComponent(driveId)}` : base;
}

async function getFolderInfoById(folderId: string, authMode: DriveAuthMode): Promise<RootFolderInfo> {
  const response = await driveRequest(
    `files/${encodeURIComponent(folderId)}?supportsAllDrives=true&fields=id,driveId,mimeType,trashed,capabilities(canAddChildren)`,
    {},
    authMode,
  );
  const info = await response.json() as {
    id?: string;
    driveId?: string;
    mimeType?: string;
    capabilities?: { canAddChildren?: boolean };
  };
  const resolvedDriveId = typeof info.driveId === "string" ? info.driveId.trim() : "";
  if (info.id !== folderId || info.mimeType !== "application/vnd.google-apps.folder" || ("trashed" in info && info.trashed)) throw new DriveError("Invalid root", 503);
  const isSharedDrive = Boolean(resolvedDriveId);
  return {
    id: info.id || folderId,
    driveId: resolvedDriveId,
    canAddChildren: info.capabilities?.canAddChildren === true,
    isSharedDrive,
  };
}

async function getSharedDriveInfo(driveId: string, authMode: DriveAuthMode): Promise<RootFolderInfo> {
  const response = await driveRequest(
    `drives/${encodeURIComponent(driveId)}?fields=id,capabilities(canAddChildren)`,
    {},
    authMode,
  );
  const info = await response.json() as {
    id?: string;
    capabilities?: { canAddChildren?: boolean };
  };
  return {
    id: info.id || driveId,
    driveId: info.id === driveId ? driveId : "",
    canAddChildren: info.capabilities?.canAddChildren === true,
    isSharedDrive: true,
  };
}

async function resolveRootFolderId(authMode: DriveAuthMode): Promise<{ id: string; driveId: string }> {
  const configuredRootId = getConfiguredRootFolderId();
  const configuredSharedDriveId = getConfiguredSharedDriveId();
  if (configuredRootId) return { id: configuredRootId, driveId: configuredSharedDriveId };
  if (configuredSharedDriveId) return { id: configuredSharedDriveId, driveId: configuredSharedDriveId };

  const query = `name = '${escapeDriveQueryValue(ROOT_FOLDER_NAME)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const search = await driveRequest(
    `files?q=${encodeURIComponent(query)}&pageSize=10&${buildDriveListParams("")}&fields=files(id,name,driveId)`,
    {},
    authMode,
  );
  const found = (await search.json()) as { files?: Array<{ id: string; driveId?: string }> };
  return { id: found.files?.[0]?.id || "", driveId: found.files?.[0]?.driveId || "" };
}

async function resolveUploadTarget(): Promise<{ root: RootFolderInfo; authMode: "write" | "oauth" }> {
  const uploadMode = getUploadMode();
  const configuredRootId = getConfiguredRootFolderId();
  const configuredSharedDriveId = getConfiguredSharedDriveId();

  if (configuredSharedDriveId && (!hasServiceAccountConfig() || uploadMode === "oauth")) throw new DriveError("Shared Drive requires service account", 503);
  if (uploadMode === "oauth") {
    if (!hasOAuthConfig()) {
      throw new DriveError(
        "ยังไม่ได้ตั้งค่า Google OAuth สำหรับการอัปโหลด",
        503,
        "missing_oauth",
      );
    }
    const existing = await resolveRootFolderId("oauth");
    if (existing.id) {
      return {
        root: { id: existing.id, driveId: existing.driveId, canAddChildren: true, isSharedDrive: Boolean(existing.driveId) },
        authMode: "oauth",
      };
    }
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
    return {
      root: { id: folder.id, driveId: "", canAddChildren: true, isSharedDrive: false },
      authMode: "oauth",
    };
  }

  // Primary durable path: Service Account uploading into a Google Workspace Shared Drive.
  if (hasServiceAccountConfig()) {
    let targetInfo: RootFolderInfo | null = null;
    if (configuredRootId) {
      if (configuredSharedDriveId) {
        targetInfo = await getFolderInfoById(configuredRootId, "write");
        if (targetInfo.driveId !== configuredSharedDriveId) throw new DriveError("Shared Drive mismatch", 503);
      } else {
        targetInfo = await getFolderInfoById(configuredRootId, "write");
      }
    } else if (configuredSharedDriveId) {
      targetInfo = await getSharedDriveInfo(configuredSharedDriveId, "write");
    }

    if (configuredSharedDriveId && targetInfo?.driveId !== configuredSharedDriveId) throw new DriveError("Shared Drive mismatch", 503);
    if (targetInfo?.isSharedDrive && targetInfo.driveId) {
      if (!targetInfo.canAddChildren) {
        throw new DriveError(
          "Service Account ไม่มีสิทธิ์อัปโหลดใน Shared Drive กรุณากำหนดบทบาทเป็น Content Manager",
          403,
          "shared_drive_permission_denied",
        );
      }
      return { root: targetInfo, authMode: "write" };
    }

    if (uploadMode === "service_account") {
      throw new DriveError(
        "Service Account ไม่สามารถอัปโหลดไปยัง My Drive ส่วนตัวได้ กรุณาตั้งค่า Google Workspace Shared Drive (GOOGLE_DRIVE_SHARED_DRIVE_ID) และให้สิทธิ์ Content Manager",
        503,
        "shared_drive_required",
      );
    }
  } else if (uploadMode === "service_account") {
    throw new DriveError(
      "ยังไม่ได้ตั้งค่าตัวแปร GOOGLE_SERVICE_ACCOUNT_JSON สำหรับการอัปโหลดแบบ Service Account",
      503,
      "missing_service_account",
    );
  }

  // Auto mode fallback ONLY for legacy personal My Drive when User OAuth vars are configured.
  if (hasOAuthConfig()) {
    console.warn("[drive] Using legacy User OAuth upload because no Shared Drive is configured for the Service Account.");
    const existing = await resolveRootFolderId("oauth");
    if (existing.id) {
      return {
        root: { id: existing.id, driveId: existing.driveId, canAddChildren: true, isSharedDrive: Boolean(existing.driveId) },
        authMode: "oauth",
      };
    }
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
    return {
      root: { id: folder.id, driveId: "", canAddChildren: true, isSharedDrive: false },
      authMode: "oauth",
    };
  }

  throw new DriveError(
    "ระบบอัปโหลดยังไม่พร้อมใช้งาน: ต้องตั้งค่า Google Workspace Shared Drive (GOOGLE_DRIVE_SHARED_DRIVE_ID) พร้อมสิทธิ์ Content Manager สำหรับ Service Account หรือตั้งค่า User OAuth ที่ใช้งานได้",
    503,
    "shared_drive_required",
  );
}

async function findOrCreateFolder(
  name: string,
  parentId: string,
  driveId: string,
  authMode: "write" | "oauth",
) {
  const safeName = escapeDriveQueryValue(name);
  const safeParent = escapeDriveQueryValue(parentId);
  const query = `name = '${safeName}' and '${safeParent}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const search = await driveRequest(
    `files?q=${encodeURIComponent(query)}&pageSize=10&${buildDriveListParams(driveId)}&fields=files(id,name)`,
    {},
    authMode,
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
    authMode,
  );
  const folder = await created.json() as { id: string };
  cachedPublicFolderIds = null;
  publicFolderIdsExpiresAt = 0;
  return folder.id;
}

async function getPublicMediaFolderIds() {
  const { id: rootId, driveId } = await resolveRootFolderId("read");
  if (!rootId) return new Set<string>();

  const cacheKey = `${driveId}:${rootId}`;
  if (
    cachedPublicFolderIds
    && cachedPublicFolderRootKey === cacheKey
    && Date.now() < publicFolderIdsExpiresAt
  ) {
    return cachedPublicFolderIds;
  }

  const safeRoot = escapeDriveQueryValue(rootId);
  const query = `'${safeRoot}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const response = await driveRequest(
    `files?q=${encodeURIComponent(query)}&pageSize=50&${buildDriveListParams(driveId)}&fields=files(id,name)`,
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
  cachedPublicFolderRootKey = cacheKey;
  publicFolderIdsExpiresAt = Date.now() + PUBLIC_FOLDER_CACHE_TTL_MS;
  return folderIds;
}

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
  if (!folderName) throw new DriveError("ไม่พบหมวดจัดเก็บภาพที่กำหนด", 400, "invalid_folder");
  if (!allowedMimeTypes.includes(file.type)) {
    throw new DriveError("รองรับเฉพาะไฟล์ JPG, PNG, WebP และ GIF", 415, "unsupported_media_type");
  }
  if (file.size <= 0 || file.size > maxImageSize) {
    throw new DriveError("ไฟล์ภาพต้องมีขนาดไม่เกิน 10 MB", 413, "file_too_large");
  }

  // Validate the actual file signature, not only the client-provided MIME type.
  const fileBuffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageSignature(fileBuffer, file.type)) {
    throw new DriveError("ชนิดไฟล์ไม่ตรงกับข้อมูลภาพจริง กรุณาเลือกไฟล์ภาพใหม่", 415, "invalid_signature");
  }

  const { root, authMode } = await resolveUploadTarget();
  const folderId = await findOrCreateFolder(folderName, root.id, root.driveId, authMode);
  const token = await getAccessToken(authMode);

  const boundary = `yp-boundary-${crypto.randomUUID()}`;
  const metadata = { name: file.name || `upload-${Date.now()}`, parents: [folderId],
    ...(authMode === "write" && getConfiguredSharedDriveId() && process.env.SCYP_MEDIA_CLEANUP === "true" ? {
      appProperties: { scypOwner: requiredEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID"), scypRoot: root.id, scypParent: folderId },
    } : {}),
  };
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
  if (!response.ok) {
    const status = response.status === 403 ? 403 : response.status === 429 ? 503 : 502;
    throw new DriveError(`Google Drive upload failed (${response.status})`, status, `upload_http_${response.status}`);
  }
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
    throw new DriveError("Media file is not in a public council folder", 404, "not_in_public_folder");
  }

  if (!allowedMimeTypes.includes(metadata.mimeType || "")) {
    throw new DriveError("Unsupported media type", 415, "unsupported_media_type");
  }
  const size = Number(metadata.size || 0);
  if (!Number.isFinite(size) || size <= 0 || size > maxImageSize) {
    throw new DriveError("Invalid media size", 413, "invalid_media_size");
  }

  const mediaResponse = await driveRequest(
    `files/${encodeURIComponent(fileId)}?supportsAllDrives=true&alt=media`,
    {},
    "read",
  );
  const bytes = Buffer.from(await mediaResponse.arrayBuffer());
  if (bytes.length !== size || !hasValidImageSignature(bytes, metadata.mimeType!)) {
    throw new DriveError("Media content does not match its declared image type", 502, "invalid_media_content");
  }
  return { body: new Uint8Array(bytes), mimeType: metadata.mimeType!, name: metadata.name || "image" };
}

export async function getPickerAccessToken() {
  // Never expose a Service Account access token to the browser-side Google Picker.
  return getOAuthAccessToken();
}

export async function trashManagedImage(id: string, unreferenced: () => Promise<boolean>) {
  const driveId = getConfiguredSharedDriveId();
  if (!driveId || process.env.SCYP_MEDIA_CLEANUP !== "true") throw new DriveError("Cleanup disabled", 503);
  const root = (await resolveUploadTarget()).root.id;
  const path = "files/" + encodeURIComponent(id) + "?supportsAllDrives=true";
  const fileResponse = await driveRequest(path +
    "&fields=id,trashed,mimeType,driveId,parents,appProperties,capabilities(canTrash)", {}, "write");
  const file = await fileResponse.json();
  const tag = file.appProperties;
  if (file.id !== id || file.trashed || !allowedMimeTypes.includes(file.mimeType) ||
      file.driveId !== driveId || file.parents?.length !== 1 || !file.capabilities?.canTrash ||
      tag?.scypOwner !== requiredEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID") ||
      tag.scypRoot !== root || tag.scypParent !== file.parents[0]) return "preserved";
  const parent = await (await driveRequest("files/" + encodeURIComponent(tag.scypParent) +
    "?supportsAllDrives=true&fields=name,driveId,parents,trashed,mimeType", {}, "write")).json();
  if (parent.trashed || parent.driveId !== driveId || parent.parents?.length !== 1 || parent.parents[0] !== root ||
      parent.mimeType !== "application/vnd.google-apps.folder" || !allowedPublicFolderNames.has(parent.name)) return "preserved";
  const acl = await (await driveRequest("files/" + encodeURIComponent(id) +
    "/permissions?supportsAllDrives=true&fields=nextPageToken,permissions(type,permissionDetails(inherited))", {}, "write")).json();
  if (acl.nextPageToken || !acl.permissions?.length ||
      !acl.permissions.every((entry: { type: string; permissionDetails?: { inherited: boolean }[] }) =>
        ["user", "group"].includes(entry.type) && entry.permissionDetails?.length &&
        entry.permissionDetails.every(d => d.inherited === true))) return "preserved";
  const etag = fileResponse.headers.get("etag");
  if (!etag || etag.startsWith("W/") || !(await unreferenced())) return "preserved";
  await driveRequest(path + "&fields=trashed", {
    method: "PATCH", headers: { "If-Match": etag, "Content-Type": "application/json" },
    body: JSON.stringify({ trashed: true }), signal: AbortSignal.timeout(6000),
  }, "write");
  return "trashed";
}
