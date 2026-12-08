import sharp from "sharp";
import { GET as existingPrintImage } from "@/app/api/print-image/route";

const cached = new Map<string, { bytes: Uint8Array; at: number }>();
const pending = new Map<string, Promise<Uint8Array>>();
let active = 0;
const queue: Array<() => void> = [];

/** Sandbox thumbnails reuse the existing read-only photo proxy. No provider
 * credentials or publisher session are forwarded by this image-only boundary. */
export async function agencyThumbnail(request: Request): Promise<Response> {
  const source = new URL(request.url).searchParams.get("url") || "";
  try { const url = new URL(source); if (!['https:', 'http:'].includes(url.protocol) || source.length > 4096) throw new Error(); }
  catch { return Response.json({ error: "Invalid photograph URL." }, { status: 400 }); }
  try {
    const saved = cached.get(source);
    let bytes = saved && Date.now() - saved.at < 300_000 ? saved.bytes : undefined;
    if (!bytes) {
      if (!pending.has(source)) {
        if (queue.length >= 128) return Response.json({ error: "Photographs are busy. Retry shortly." }, { status: 503 });
        pending.set(source, (async () => {
          if (active >= 2) await new Promise<void>(resolve => queue.push(resolve));
          active++;
          try {
            // News CDNs negotiate AVIF when the print proxy advertises it.
            // Request the actual JPEG/PNG representation for server resizing;
            // protected agency assets retain the existing authenticated proxy.
            let image: Response | undefined;
            const signal = AbortSignal.timeout(20000);
            for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
              try { image = await fetch(source, { headers: { Accept: "image/jpeg,image/png", "User-Agent": "NewspaperGeneratorPrintExport/1.0" }, credentials: "omit", signal }); if (image.ok) break; }
              catch { /* The source can close a reused connection. Retry this read. */ }
              if (attempt < 2 && !signal.aborted) await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
            }
            if (image?.status === 401 || image?.status === 403) image = await existingPrintImage(new Request(`http://sandbox.internal/api/print-image?${new URLSearchParams({ url: source })}`));
            if (!image?.ok) throw new Error();
            const input = new Uint8Array(await image.arrayBuffer()); if (input.byteLength > 20 * 1024 * 1024) throw new Error();
            const result = new Uint8Array(await sharp(input, { failOn: "error", limitInputPixels: 40_000_000 }).rotate().resize({ width: 192, height: 128, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer());
            if (cached.size >= 64) cached.delete(cached.keys().next().value!);
            cached.set(source, { bytes: result, at: Date.now() }); return result;
          } finally { active--; queue.shift()?.(); }
        })());
      }
      try { bytes = await pending.get(source)!; } finally { pending.delete(source); }
    }
    return new Response(bytes as BodyInit, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
  } catch { return Response.json({ error: "This photograph is unavailable." }, { status: 502 }); }
}
