import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { afterEach, before, beforeEach, test } from "node:test";
import ts from "typescript";

let driveModule;
let testServiceAccountJson;
const originalFetch = globalThis.fetch;
const envKeys = [
  "GOOGLE_SERVICE_ACCOUNT_JSON",
  "GOOGLE_DRIVE_ROOT_FOLDER_ID",
  "GOOGLE_DRIVE_SHARED_DRIVE_ID",
  "GOOGLE_DRIVE_UPLOAD_MODE",
  "GOOGLE_DRIVE_CLIENT_ID",
  "GOOGLE_DRIVE_CLIENT_SECRET",
  "GOOGLE_DRIVE_REFRESH_TOKEN",
];

const validPngBytes = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

function makePngFile(name = "test.png") {
  return new File([validPngBytes], name, { type: "image/png" });
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function decodeJwtClaim(assertion) {
  const parts = String(assertion || "").split(".");
  assert.equal(parts.length, 3);
  return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
}

function clearDriveEnv() {
  for (const key of envKeys) delete process.env[key];
}

before(async () => {
  const { privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  testServiceAccountJson = JSON.stringify({
    type: "service_account",
    client_email: "drive-test@example.iam.gserviceaccount.com",
    private_key: privateKey,
    token_uri: "https://oauth2.googleapis.com/token",
  });

  const source = fs.readFileSync("lib/server/google-drive.ts", "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  driveModule = await import(
    "data:text/javascript;base64," + Buffer.from(transpiled).toString("base64")
  );
});

beforeEach(() => {
  clearDriveEnv();
  driveModule.__resetDriveCachesForTests();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearDriveEnv();
  driveModule.__resetDriveCachesForTests();
});

test("Service Account JWT signs read and write scopes separately and caches tokens", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  process.env.GOOGLE_DRIVE_SHARED_DRIVE_ID = "0ASharedDriveId123";
  process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "RootFolderInShared123";

  const tokenScopes = [];
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const urlStr = String(url);
    calls.push({ url: urlStr, method: init.method || "GET", headers: init.headers });
    if (urlStr === "https://oauth2.googleapis.com/token") {
      const params = init.body instanceof URLSearchParams ? init.body : new URLSearchParams(String(init.body));
      const claim = decodeJwtClaim(params.get("assertion"));
      tokenScopes.push(claim.scope);
      return jsonResponse({ access_token: `sa-token-${tokenScopes.length}`, expires_in: 3600 });
    }
    if (urlStr.includes("/drive/v3/files/RootFolderInShared123?")) {
      return jsonResponse({
        id: "RootFolderInShared123",
        driveId: "0ASharedDriveId123",
        mimeType: "application/vnd.google-apps.folder",
        capabilities: { canAddChildren: true },
      });
    }
    if (urlStr.includes("/drive/v3/files?q=") && urlStr.includes("01%20-%20Branding")) {
      return jsonResponse({ files: [{ id: "BrandingFolderId1", name: "01 - Branding" }] });
    }
    if (urlStr.includes("/upload/drive/v3/files?")) {
      return jsonResponse({
        id: "UploadedFileId1",
        name: "test.png",
        mimeType: "image/png",
        size: String(validPngBytes.length),
      });
    }
    if (urlStr.includes("/drive/v3/files/UploadedFileId1?supportsAllDrives=true&fields=")) {
      return jsonResponse({
        id: "UploadedFileId1",
        name: "test.png",
        mimeType: "image/png",
        size: String(validPngBytes.length),
        parents: ["BrandingFolderId1"],
      });
    }
    if (urlStr.includes("/drive/v3/files?q=") && urlStr.includes("RootFolderInShared123")) {
      return jsonResponse({ files: [{ id: "BrandingFolderId1", name: "01 - Branding" }] });
    }
    if (urlStr.includes("/drive/v3/files/UploadedFileId1?supportsAllDrives=true&alt=media")) {
      return new Response(validPngBytes, { status: 200, headers: { "Content-Type": "image/png" } });
    }
    throw new Error(`Unexpected fetch: ${urlStr}`);
  };

  // Upload uses write scope and Shared Drive query params without ANY OAuth refresh token!
  const uploaded = await driveModule.uploadImage(makePngFile(), "branding");
  assert.equal(uploaded.id, "UploadedFileId1");
  assert.deepEqual(tokenScopes, ["https://www.googleapis.com/auth/drive"]);

  const searchCall = calls.find((c) => c.url.includes("01%20-%20Branding"));
  assert.ok(searchCall?.url.includes("supportsAllDrives=true"));
  assert.ok(searchCall?.url.includes("includeItemsFromAllDrives=true"));
  assert.ok(searchCall?.url.includes("corpora=drive"));
  assert.ok(searchCall?.url.includes("driveId=0ASharedDriveId123"));

  // Second upload reuses cached write token
  await driveModule.uploadImage(makePngFile("second.png"), "branding");
  assert.equal(tokenScopes.length, 1);

  // Public media read uses separate least-privilege drive.readonly scope
  const image = await driveModule.getDriveImage("UploadedFileId1");
  assert.equal(image.mimeType, "image/png");
  assert.equal(image.body.length, validPngBytes.length);
  assert.deepEqual(tokenScopes, [
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/drive.readonly",
  ]);
});

test("Shared Drive upload works when only GOOGLE_DRIVE_SHARED_DRIVE_ID is configured and creates missing subfolder", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  process.env.GOOGLE_DRIVE_SHARED_DRIVE_ID = "0ASharedRootOnly";
  process.env.GOOGLE_DRIVE_UPLOAD_MODE = "service_account";

  let createdFolderBody = null;
  globalThis.fetch = async (url, init = {}) => {
    const urlStr = String(url);
    if (urlStr === "https://oauth2.googleapis.com/token") {
      return jsonResponse({ access_token: "sa-write", expires_in: 3600 });
    }
    if (urlStr.includes("/drive/v3/drives/0ASharedRootOnly?")) {
      return jsonResponse({ id: "0ASharedRootOnly", capabilities: { canAddChildren: true } });
    }
    if (urlStr.includes("/drive/v3/files?q=")) {
      return jsonResponse({ files: [] });
    }
    if (urlStr.includes("/drive/v3/files?supportsAllDrives=true&fields=id") && init.method === "POST") {
      createdFolderBody = JSON.parse(String(init.body));
      return jsonResponse({ id: "CreatedPoliciesFolder" });
    }
    if (urlStr.includes("/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true")) {
      return jsonResponse({ id: "NewPolicyImg", name: "policy.png", mimeType: "image/png" });
    }
    throw new Error(`Unexpected fetch: ${urlStr}`);
  };

  const result = await driveModule.uploadImage(makePngFile("policy.png"), "policies");
  assert.equal(result.id, "NewPolicyImg");
  assert.deepEqual(createdFolderBody, {
    name: "08 - Policies",
    mimeType: "application/vnd.google-apps.folder",
    parents: ["0ASharedRootOnly"],
  });
});

test("Shared Drive upload fails with 403 when Service Account lacks Content Manager (canAddChildren: false)", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  process.env.GOOGLE_DRIVE_SHARED_DRIVE_ID = "0AReadOnlySharedDrive";

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr === "https://oauth2.googleapis.com/token") {
      return jsonResponse({ access_token: "sa-write", expires_in: 3600 });
    }
    if (urlStr.includes("/drive/v3/drives/0AReadOnlySharedDrive?")) {
      return jsonResponse({ id: "0AReadOnlySharedDrive", capabilities: { canAddChildren: false } });
    }
    throw new Error(`Unexpected fetch: ${urlStr}`);
  };

  await assert.rejects(
    () => driveModule.uploadImage(makePngFile(), "branding"),
    (err) => err.status === 403 && err.code === "shared_drive_permission_denied",
  );
});

test("Personal My Drive folder never silently uploads with Service Account (no OAuth configured)", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "PersonalMyDriveFolder";

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr === "https://oauth2.googleapis.com/token") {
      return jsonResponse({ access_token: "sa-write", expires_in: 3600 });
    }
    if (urlStr.includes("/drive/v3/files/PersonalMyDriveFolder?")) {
      return jsonResponse({
        id: "PersonalMyDriveFolder",
        mimeType: "application/vnd.google-apps.folder",
        capabilities: { canAddChildren: false },
      });
    }
    throw new Error(`Unexpected fetch: ${urlStr}`);
  };

  await assert.rejects(
    () => driveModule.uploadImage(makePngFile(), "branding"),
    (err) => err.status === 503 && err.code === "shared_drive_required",
  );
});

test("Auto mode falls back to legacy User OAuth for personal My Drive and reports invalid_grant safely", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "PersonalMyDriveFolder";
  process.env.GOOGLE_DRIVE_CLIENT_ID = "client.apps.googleusercontent.com";
  process.env.GOOGLE_DRIVE_CLIENT_SECRET = "secret-value";
  process.env.GOOGLE_DRIVE_REFRESH_TOKEN = "1//expired-token";

  globalThis.fetch = async (url, init = {}) => {
    const urlStr = String(url);
    if (urlStr === "https://oauth2.googleapis.com/token") {
      const params = init.body instanceof URLSearchParams ? init.body : new URLSearchParams(String(init.body));
      if (params.get("grant_type") === "refresh_token") {
        return jsonResponse({ error: "invalid_grant", error_description: "Token has been expired or revoked." }, 400);
      }
      return jsonResponse({ access_token: "sa-write", expires_in: 3600 });
    }
    if (urlStr.includes("/drive/v3/files/PersonalMyDriveFolder?")) {
      return jsonResponse({
        id: "PersonalMyDriveFolder",
        mimeType: "application/vnd.google-apps.folder",
        capabilities: { canAddChildren: false },
      });
    }
    throw new Error(`Unexpected fetch: ${urlStr}`);
  };

  await assert.rejects(
    () => driveModule.uploadImage(makePngFile(), "branding"),
    (err) => err.status === 502 && err.code === "invalid_grant" && !err.message.includes("secret-value") && !err.message.includes("expired-token"),
  );
});

test("getDriveImage rejects non-public files with 404 before MIME/size check (prevents probing)", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "RootId123";

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr === "https://oauth2.googleapis.com/token") {
      return jsonResponse({ access_token: "sa-read", expires_in: 3600 });
    }
    if (urlStr.includes("/drive/v3/files/PrivateDocId123?")) {
      return jsonResponse({
        id: "PrivateDocId123",
        mimeType: "application/pdf",
        size: "999999999",
        parents: ["SomePrivateFolder"],
      });
    }
    if (urlStr.includes("/drive/v3/files?q=")) {
      return jsonResponse({ files: [{ id: "PublicBrandingId", name: "01 - Branding" }] });
    }
    throw new Error(`Unexpected fetch: ${urlStr}`);
  };

  await assert.rejects(
    () => driveModule.getDriveImage("PrivateDocId123"),
    (err) => err.status === 404 && err.code === "not_in_public_folder",
  );
});

test("uploadImage rejects unsupported MIME, invalid signature, oversized file, and invalid folder key", async () => {
  await assert.rejects(
    () => driveModule.uploadImage(makePngFile(), "not-allowed"),
    (err) => err.status === 400 && err.code === "invalid_folder",
  );
  await assert.rejects(
    () => driveModule.uploadImage(new File(["hello"], "x.txt", { type: "text/plain" }), "branding"),
    (err) => err.status === 415 && err.code === "unsupported_media_type",
  );
  await assert.rejects(
    () => driveModule.uploadImage(new File(["not-a-png"], "fake.png", { type: "image/png" }), "branding"),
    (err) => err.status === 415 && err.code === "invalid_signature",
  );
  const big = new Uint8Array(10 * 1024 * 1024 + 1);
  big.set(validPngBytes, 0);
  await assert.rejects(
    () => driveModule.uploadImage(new File([big], "big.png", { type: "image/png" }), "branding"),
    (err) => err.status === 413 && err.code === "file_too_large",
  );
});

test("invalid Service Account JSON and invalid upload mode fail closed with 503", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = "{not-valid-json";
  process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "RootId";
  await assert.rejects(
    () => driveModule.getDriveImage("AnyFileId12345"),
    (err) => err.status === 503 && err.code === "invalid_service_account_json",
  );

  driveModule.__resetDriveCachesForTests();
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({ client_email: "a@b.com" });
  await assert.rejects(
    () => driveModule.getDriveImage("AnyFileId12345"),
    (err) => err.status === 503 && err.code === "invalid_service_account_json",
  );

  process.env.GOOGLE_DRIVE_UPLOAD_MODE = "unknown-mode";
  await assert.rejects(
    () => driveModule.uploadImage(makePngFile(), "branding"),
    (err) => err.status === 503 && err.code === "invalid_upload_mode",
  );
});

test("getPickerAccessToken strictly uses User OAuth and never leaks Service Account tokens", async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_JSON = testServiceAccountJson;
  await assert.rejects(
    () => driveModule.getPickerAccessToken(),
    (err) => err.status === 503 && err.code === "missing_env",
  );

  process.env.GOOGLE_DRIVE_CLIENT_ID = "client.apps.googleusercontent.com";
  process.env.GOOGLE_DRIVE_CLIENT_SECRET = "secret-value";
  process.env.GOOGLE_DRIVE_REFRESH_TOKEN = "1//valid-refresh";
  globalThis.fetch = async (url, init = {}) => {
    const params = init.body instanceof URLSearchParams ? init.body : new URLSearchParams(String(init.body));
    assert.equal(params.get("grant_type"), "refresh_token");
    return jsonResponse({ access_token: "user-oauth-picker-token", expires_in: 3600 });
  };
  const token = await driveModule.getPickerAccessToken();
  assert.equal(token, "user-oauth-picker-token");
});
