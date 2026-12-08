import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/manual-news/[...path]/route";
test("intake proxy rejects arbitrary routes, missing login, cross-origin forms and oversized requests", async () => {
  const call = (path: string[], body?: string, headers: Record<string, string> = {}) => (body === undefined ? GET : POST)(new NextRequest(`https://generator.test/api/manual-news/${path.join("/")}`, { method: body === undefined ? "GET" : "POST", headers, body }), { params: Promise.resolve({ path }) });
  assert.equal((await call(["account"])).status, 404);
  assert.equal((await call(["stories"])).status, 401);
  assert.equal((await call(["intake", "a".repeat(43)], "{}", { origin: "https://attacker.test", "content-type": "application/json" })).status, 403);
  assert.equal((await call(["intake", "a".repeat(43)], "{}", { origin: "https://generator.test", "content-type": "application/json", "content-length": String(6 * 1024 * 1024) })).status, 413);
});
test("fixed upstream ignores browser-selected URLs and public requests never forward publisher credentials", async () => {
  const fetchBefore = globalThis.fetch, baseBefore = process.env.PAGEMINT_PORTAL_API_BASE;
  process.env.PAGEMINT_PORTAL_API_BASE = "http://portal.internal/api/v1"; let captured: { url: string; auth: string | null } | undefined;
  globalThis.fetch = async (url, init) => { captured = { url: String(url), auth: new Headers(init?.headers).get("Authorization") }; return Response.json({ name: "Reporters" }); };
  try { const response = await GET(new NextRequest(`https://generator.test/api/manual-news/intake/${"a".repeat(43)}?apiBase=http://attacker.test`, { headers: { Authorization: "Bearer publisher-credential" } }), { params: Promise.resolve({ path: ["intake", "a".repeat(43)] }) }); assert.equal(response.status, 200); assert.ok(captured!.url.startsWith("http://portal.internal/api/v1/manual-news/intake/")); assert.equal(captured!.auth, null); }
  finally { globalThis.fetch = fetchBefore; if (baseBefore === undefined) delete process.env.PAGEMINT_PORTAL_API_BASE; else process.env.PAGEMINT_PORTAL_API_BASE = baseBefore; }
});
