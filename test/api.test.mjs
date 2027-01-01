import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { generateKeyPairSync } from "node:crypto";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) return next(new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    return next(specifier === "next/server" ? "next/server.js" : specifier, context);
  },
});
const { POST: upload } = await import("../app/api/drive/upload/route.ts");
const { POST: picker } = await import("../app/api/drive/picker-token/route.ts");
const { GET: media } = await import("../app/api/media/[id]/route.ts");

const key = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ format: "pem", type: "pkcs8" });
const secret = JSON.stringify({ client_email: "test@example.org", private_key: key });
Object.assign(process.env, {
  NEXT_PUBLIC_FIREBASE_API_KEY: "demo", NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-scyp-rules",
  GOOGLE_DRIVE_SHARED_DRIVE_ID: "shared", GOOGLE_DRIVE_ROOT_FOLDER_ID: "root",
  GOOGLE_SERVICE_ACCOUNT_JSON: secret,
  GOOGLE_DRIVE_CLIENT_ID: "demo", GOOGLE_DRIVE_CLIENT_SECRET: "demo", GOOGLE_DRIVE_REFRESH_TOKEN: "demo",
});
const email = "test@yantakao.ac.th";
const claims = { sub: "student", aud: "demo-scyp-rules", email, email_verified: true, firebase: { sign_in_provider: "google.com" } };
function request(body, overrides = {}) {
  const token = "demo." + Buffer.from(JSON.stringify({ ...claims, ...overrides })).toString("base64url") + ".demo";
  return new Request("http://localhost", { method: "POST", body, headers: { authorization: "Bearer " + token } });
}
const json = value => Response.json(value);
let active = true;
let drive = "shared";
let uploads = 0;
let parent = "folder";
globalThis.fetch = async (url, init) => {
  if (url.startsWith("https://identitytoolkit.googleapis.com/")) return json({ users: [{ localId: "student", email }] });
  if (url.includes("/adminMembers/")) return json({ fields: { active: { booleanValue: active } } });
  if (url.includes("oauth2.googleapis.com")) {
    const jwt = init.body.get("assertion");
    const scope = jwt ? JSON.parse(Buffer.from(jwt.split(".")[1], "base64url")).scope.split("/").pop() : "picker";
    return json({ access_token: scope });
  }
  const u = new URL(url);
  assert.equal(u.searchParams.get("supportsAllDrives"), "true");
  const read = url.includes("image123456") || url.includes("pageSize=50");
  assert.equal(init.headers.Authorization, read ? "Bearer drive.readonly" : "Bearer drive");
  if (url.includes("/files/root?")) return json({ id: "root", driveId: drive, mimeType: "application/vnd.google-apps.folder", capabilities: { canAddChildren: true } });
  if (url.includes("files?q=")) {
    assert.equal(u.searchParams.get("driveId"), "shared");
    assert.equal(u.searchParams.get("corpora"), "drive");
    return json({ files: read ? [{ id: "folder", name: "01 - Branding" }] : [] });
  }
  if (url.includes("/upload/")) {
    uploads++;
    assert.match(Buffer.from(init.body).toString(), /"parents":\["folder"\]/);
    return json({ id: "image123456", name: "test.gif" });
  }
  if (url.includes("alt=media")) return new Response("GIF89a");
  if (url.includes("image123456")) return json({ mimeType: "image/gif", parents: [parent], size: "6" });
  assert.deepEqual(JSON.parse(init.body).parents, ["root"]);
  return json({ id: "folder" });
};

test("admin upload, Shared Drive folder creation, media membership and isolated Picker", async () => {
  const form = new FormData();
  form.set("folder", "branding");
  form.set("file", new File(["invalid"], "test.gif", { type: "image/gif" }));
  assert.equal((await upload(new Request("http://localhost"))).status, 401);
  active = false;
  assert.equal((await upload(request(form))).status, 403);
  active = true;
  assert.equal((await upload(request(form))).status, 415);
  form.set("file", new File(["GIF89a"], "test.gif", { type: "image/gif" }));
  drive = "";
  assert.equal((await upload(request(form))).status, 503);
  assert.equal(uploads, 0);
  drive = "wrong";
  assert.equal((await upload(request(form))).status, 503);
  assert.equal(uploads, 0);
  drive = "shared";
  assert.equal((await (await upload(request(form))).json()).url, "/api/media/image123456");
  assert.equal(uploads, 1);
  const read = () => media(request(), { params: Promise.resolve({ id: "image123456" }) });
  assert.equal(await (await read()).text(), "GIF89a");
  parent = "private";
  assert.equal((await read()).status, 404);
  assert.equal((await (await picker(request())).json()).accessToken, "picker");
});

test("cleanup checks Drive ownership, direct sharing, references and the lease before a conditional trash", async () => {
  const { POST } = await import("../app/api/drive/cleanup/route.ts");
  const original = globalThis.fetch;
  const id = "managedFile001";
  const tag = { scypParent:"folder", scypOwner:"demo-scyp-rules", scypRoot:"root" };
  const invoke = () => POST(request(JSON.stringify({jobId:"a".repeat(20)})));
  let scenario = "", trash = 0, done = 0, releases = 0;
  globalThis.fetch = async (url, init) => {
    if (/identitytoolkit|adminMembers|oauth2|files\/root\?/.test(url)) return original(url,init);
    if (url.startsWith("https://firestore.googleapis.com/")) {
      if (url.endsWith(":commit")) {
        const write = JSON.parse(init.body).writes[0];
        if (write.update) return json({writeResults:[{updateTime:"v1"}]});
        if (write.delete.includes("mediaMaintenance")) releases++;
        else done++;
        return json({});
      }
      if (url.includes("mediaCleanupJobs")) return json({fields:{fileId:{stringValue:id}},updateTime:"t"});
      if (url.includes("mediaMaintenance")) return json({updateTime:scenario==="race"?"v2":"v1"});
      if (url.includes("/albums?")) {
        if (scenario==="offline") return new Response("",{status:503});
        if (scenario==="linked") return url.endsWith("pageToken=next")
          ? json({documents:[{fields:{coverImage:{stringValue:"/api/media/"+id}}}]})
          : json({nextPageToken:"next"});
      }
      return json({});
    }
    assert.equal(init.headers.Authorization,"Bearer drive");
    if (url.includes("/permissions?")) return json({permissions:[{type:"user",permissionDetails:[{inherited:scenario!=="shared"}]}]});
    if (url.includes("files/folder?")) return json({driveId:"shared",mimeType:"application/vnd.google-apps.folder",
      parents:[scenario==="moved"?"somewhere":"root"],name:"01 - Branding"});
    assert.ok(url.includes("/files/"+id+"?supportsAllDrives=true"));
    if (init.method === "PATCH") {
      assert.equal(init.headers["If-Match"],'"rev"');
      assert.deepEqual(JSON.parse(init.body),{trashed:true});
      if (scenario==="changed") return new Response("",{status:412});
      trash++;
      return json({trashed:true});
    }
    return Response.json({id,driveId:scenario==="wrong"?"other":"shared",mimeType:"image/png",
      capabilities:{canTrash:true},parents:["folder"],trashed:scenario==="trashed",
      appProperties:scenario==="legacy"?{}:tag},{headers:scenario==="noetag"?{}:{etag:'"rev"'}});
  };
  try {
    process.env.SCYP_MEDIA_CLEANUP = "false";
    assert.equal((await invoke()).status,503);
    process.env.SCYP_MEDIA_CLEANUP = "true";
    active=false;
    assert.equal((await invoke()).status,403);
    active=true;
    for (scenario of ["legacy","wrong","shared","linked","moved","trashed","noetag"]) {
      assert.equal((await (await invoke()).json()).result,"preserved",scenario);
    }
    const completed = done;
    for (scenario of ["race","offline","changed"]) assert.equal((await invoke()).status,503,scenario);
    assert.equal(done,completed);
    assert.equal(trash,0);
    scenario="ok";
    assert.equal((await (await invoke()).json()).result,"trashed");
    assert.equal(trash,1);
    assert.equal(releases,5);
  } finally {
    globalThis.fetch=original;
    active=true;
    delete process.env.SCYP_MEDIA_CLEANUP;
  }
});

test("archive defaults to the admin year even when a newer year exists", async () => {
  const { archiveYear } = await import("../lib/archiveYear.ts");
  const years = ["2570", "2569", "2567"];
  assert.equal(archiveYear("2569", years), "2569");
  assert.equal(archiveYear("2569", years, "2567"), "2567");
  assert.equal(archiveYear("2569", years, "2566"), "2569");
  assert.equal(archiveYear("", years), "");
  assert.equal(archiveYear("2567", years), "2567");
});
