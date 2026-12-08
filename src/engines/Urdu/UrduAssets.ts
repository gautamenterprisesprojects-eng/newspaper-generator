import { URDU_FONT_FAMILIES, URDU_PROBE_TEXT } from "./UrduFonts";

const ASSET_TIMEOUT_MS = 15000;
let fontLoad: Promise<void> | undefined;

export const waitForUrduFonts = (): Promise<void> => {
  if (fontLoad) return fontLoad;
  fontLoad = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Urdu fonts could not load. Please retry.")), ASSET_TIMEOUT_MS);
    Promise.all([
      document.fonts.load(`700 30px "${URDU_FONT_FAMILIES.nastaliq}"`, URDU_PROBE_TEXT),
      document.fonts.load(`400 12px "${URDU_FONT_FAMILIES.naskh}"`, URDU_PROBE_TEXT),
      document.fonts.load(`700 12px "${URDU_FONT_FAMILIES.naskh}"`, URDU_PROBE_TEXT),
    ]).then((faces) => {
      clearTimeout(timer);
      if (faces.some((loaded) => loaded.length === 0)) {
        reject(new Error("Urdu fonts are unavailable. Please reload the page."));
      } else {
        resolve();
      }
    }, (error) => { clearTimeout(timer); reject(error); });
  }).catch((error) => {
    fontLoad = undefined;
    throw error;
  });
  return fontLoad;
};

// A stalled photograph must not hold the whole page's preview or PDF open.
export const loadUrduImage = (source: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const image = new window.Image();
    const finish = (loaded: HTMLImageElement | null) => {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (!loaded) image.removeAttribute("src");
      resolve(loaded);
    };
    const timer = setTimeout(() => finish(null), ASSET_TIMEOUT_MS);
    image.crossOrigin = "anonymous";
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = source;
  });
