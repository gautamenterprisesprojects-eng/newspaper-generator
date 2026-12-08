import type { PageMaster } from "@/types/page";

export const isCliffDualHeaderMaster = (master: Pick<PageMaster, "id">) =>
  master.id === "cliff-inside-dual-section-969x1531";

/** Page-local crop; the publisher's header asset and other pages retain their original dimensions. */
export const getCliffDualHeaderBottomRatio = (master: PageMaster) => {
  const ratio = master.headerArtworkBottomRatio;
  return Number.isFinite(ratio) && ratio! >= .35 && ratio! <= 1 ? ratio! : 1;
};

type HeaderInk = { bottomRatio: number; width: number; height: number; source: string };
const measurements = new Map<string, Promise<HeaderInk>>();

/** Keep a pixel below the last printed row so antialiased rules and descenders remain intact. */
export function findHeaderInkBottom(pixels: Uint8ClampedArray, width: number, height: number): number {
  if (!width || !height || pixels.length < width * height * 4) return 1;
  for (let y = height - 1; y >= 0; y--) {
    let ink = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (pixels[i + 3] >= 128 && Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 220) ink++;
    }
    // Ignore isolated compression specks in otherwise blank margins.
    if (ink >= Math.max(2, Math.ceil(width * .01))) {
      const ratio = Math.min(1, (y + 2) / height);
      return ratio >= .35 ? ratio : 1;
    }
  }
  return 1;
}

export function measureCliffDualHeaderInk(source: string): Promise<HeaderInk> {
  const fallback = { bottomRatio: 1, width: 0, height: 0, source };
  if (typeof document === "undefined" || typeof Image === "undefined") return Promise.resolve(fallback);
  const cached = measurements.get(source);
  if (cached) return cached;
  const measured = new Promise<HeaderInk>(resolve => {
    const image = new Image();
    const timeout = setTimeout(() => resolve(fallback), 8000);
    const finish = (result: HeaderInk) => { clearTimeout(timeout); resolve(result); };
    image.crossOrigin = "anonymous";
    image.onerror = () => finish(fallback);
    image.onload = () => {
      try {
        const width = image.naturalWidth, height = image.naturalHeight;
        if (!width || !height) return finish(fallback);
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(4096, width * 2);
        canvas.height = Math.max(1, Math.round(height * canvas.width / width));
        const context = canvas.getContext("2d");
        if (!context) return finish(fallback);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const bottomRatio = findHeaderInkBottom(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        finish({ bottomRatio, width, height, source: source.startsWith("data:") ? source : canvas.toDataURL("image/png") });
      } catch { finish(fallback); }
    };
    image.src = source;
  });
  if (measurements.size >= 12) measurements.delete(measurements.keys().next().value!);
  measurements.set(source, measured);
  return measured;
}

/** Crop only unused bottom rows. The matching shorter band preserves the printed artwork's scale. */
export async function cropCliffDualHeaderSource(source: string, bottomRatio: number): Promise<string> {
  if (!(bottomRatio >= .35 && bottomRatio < 1)) return source;
  const ink = await measureCliffDualHeaderInk(source);
  if (!ink.width || !ink.height) return source;
  const height = ink.height * bottomRatio;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ink.width}" height="${height}" viewBox="0 0 ${ink.width} ${height}"><image width="${ink.width}" height="${ink.height}" preserveAspectRatio="none" href="${ink.source}"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
