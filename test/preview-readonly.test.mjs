import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) return next(new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    return next(specifier === "next/server" ? "next/server.js" : specifier, context);
  },
});
process.env.NEXT_PUBLIC_SCYP_READ_ONLY = "1";

for (const name of ["upload", "cleanup", "picker-token"]) {
  test("preview rejects " + name + " before authentication or body parsing", async () => {
    const { POST } = await import("../app/api/drive/" + name + "/route.ts");
    assert.equal((await POST()).status, 403);
  });
}
test("preview blocks both poll mutations before database access", async () => {
  const { castVote, deleteClosedPoll } = await import("../lib/voting.ts");
  await assert.rejects(castVote(), /อ่านอย่างเดียว/);
  await assert.rejects(deleteClosedPoll(), /อ่านอย่างเดียว/);
});
