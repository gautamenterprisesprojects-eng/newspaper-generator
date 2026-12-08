import assert from "node:assert/strict";
import { loadUrduImage, waitForUrduFonts } from "./UrduAssets";

async function run() {
  const originalTimeout = globalThis.setTimeout;
  const originalClear = globalThis.clearTimeout;
  const timers = new Map<number, () => void>();
  let nextId = 0;
  let fontCalls = 0;
  let failFonts = true;
  const images: FakeImage[] = [];
  class FakeImage {
    src = "";
    crossOrigin = "";
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() { images.push(this); }
    removeAttribute(name: string) { if (name === "src") this.src = ""; }
  }
  globalThis.setTimeout = ((callback: () => void) => {
    const id = ++nextId;
    timers.set(id, callback);
    return id;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((id: number) => timers.delete(id)) as unknown as typeof clearTimeout;
  Object.defineProperty(globalThis, "window", { configurable: true, value: { Image: FakeImage } });
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    fonts: { load: async () => { fontCalls++; return failFonts ? [] : [{}]; } },
  } });
  try {
    await assert.rejects(waitForUrduFonts(), /unavailable/);
    assert.equal(timers.size, 0);
    failFonts = false;
    await waitForUrduFonts();
    await waitForUrduFonts();
    assert.equal(fontCalls, 6, "Successful font loading is cached, failed loading can retry");

    const loaded = loadUrduImage("good.jpg");
    images[0].onload!();
    assert.equal(await loaded, images[0]);
    assert.equal(timers.size, 0);
    assert.equal(images[0].onload, null);

    const failed = loadUrduImage("broken.jpg");
    images[1].onerror!();
    assert.equal(await failed, null);
    assert.equal(images[1].src, "");

    const stalled = loadUrduImage("stalled.jpg");
    for (const callback of [...timers.values()]) callback();
    assert.equal(await stalled, null, "A stalled image must release page generation/export");
    assert.equal(timers.size, 0);
    assert.equal(images[2].onload, null);
    assert.equal(images[2].src, "");
    console.log("Urdu asset success, retry, failure and timeout tests passed");
  } finally {
    globalThis.setTimeout = originalTimeout;
    globalThis.clearTimeout = originalClear;
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "document");
  }
}

void run().catch((error) => { console.error(error); process.exitCode = 1; });
