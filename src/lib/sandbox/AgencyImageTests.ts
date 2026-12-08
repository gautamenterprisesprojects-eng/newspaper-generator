import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { agencyThumbnail } from "./agencyImages.server";

test("agency AVIF becomes a bounded JPEG thumbnail without forwarding publisher credentials", async () => {
  const input = await sharp({ create: { width: 800, height: 500, channels: 3, background: { r: 20, g: 80, b: 140 } } }).avif().toBuffer();
  const original = globalThis.fetch; let authorization: string | null = null, accept: string | null = null;
  globalThis.fetch = async (_input, init) => { const headers = new Headers(init?.headers); authorization = headers.get("authorization"); accept = headers.get("accept"); return new Response(new Uint8Array(input), { headers: { "Content-Type": "image/avif" } }); };
  try {
    const result = await agencyThumbnail(new Request("https://generator.test/api/manual-news/thumbnail?url=https%3A%2F%2Fagency.test%2Factual-photo.avif", { headers: { Authorization: "Bearer publisher-session", Cookie: "private=device" } }));
    assert.equal(result.status, 200); assert.equal(result.headers.get("content-type"), "image/jpeg");
    const metadata = await sharp(new Uint8Array(await result.arrayBuffer())).metadata();
    assert.equal(metadata.format, "jpeg"); assert.equal(metadata.width, 192); assert.ok(metadata.height! <= 128);
    assert.equal(authorization, null);
    assert.equal(accept, "image/jpeg,image/png");
  } finally { globalThis.fetch = original; }
});

test("thumbnail boundary rejects non-network image schemes", async () => {
  for (const source of ["file:///private/config", "data:image/png;base64,a", "invalid"])
    assert.equal((await agencyThumbnail(new Request(`https://generator.test/api/manual-news/thumbnail?${new URLSearchParams({ url: source })}`))).status, 400);
});

test("a transient source connection failure retries without losing the thumbnail", async () => {
  const bytes = await sharp({ create: { width: 320, height: 200, channels: 3, background: "#557799" } }).jpeg().toBuffer();
  const original = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; if (calls === 1) throw new TypeError("fetch failed"); return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg" } }); };
  try {
    const response = await agencyThumbnail(new Request("https://generator.test/api/manual-news/thumbnail?url=https%3A%2F%2Fagency.test%2Ftransient.jpg"));
    assert.equal(response.status, 200); assert.equal(calls, 2); assert.equal(response.headers.get("content-type"), "image/jpeg");
  } finally { globalThis.fetch = original; }
});
