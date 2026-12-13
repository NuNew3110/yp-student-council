import { test } from "node:test";
import assert from "node:assert/strict";
import { resolvePublicImageUrl } from "../lib/public-image-url.mjs";

const fileId = "1er-mIOVjavGJe5LRSGp74pKYb2--HyVP";

test("Google Drive share links use the authenticated media proxy", () => {
  assert.equal(resolvePublicImageUrl(`https://drive.google.com/file/d/${fileId}/view`), `/api/media/${fileId}`);
  assert.equal(resolvePublicImageUrl(`https://drive.google.com/open?id=${fileId}`), `/api/media/${fileId}`);
  assert.equal(resolvePublicImageUrl(`https://drive.usercontent.google.com/download?id=${fileId}`), `/api/media/${fileId}`);
});

test("same-origin media and ordinary HTTPS images remain supported", () => {
  assert.equal(resolvePublicImageUrl(`/api/media/${fileId}`, "https://scyp.test/page"), `/api/media/${fileId}`);
  assert.equal(resolvePublicImageUrl("https://images.example.test/event.webp"), "https://images.example.test/event.webp");
});

test("unsafe schemes and Drive preview URLs without file ids are rejected", () => {
  assert.equal(resolvePublicImageUrl("javascript:alert(1)"), undefined);
  assert.equal(resolvePublicImageUrl("https://drive.google.com/drive/my-drive"), undefined);
  assert.equal(resolvePublicImageUrl("/api/media/short", "https://scyp.test/"), undefined);
});
