import { placeImage } from "./ImagePlacementEngine";
import { computeImageDrawRect, cropFromImageDrawRect, normalizeImageCropTransform } from "./computeImageDrawRect";

const assert = (condition: boolean, message: string) => {
  if (!condition) {
    throw new Error(message);
  }
};

const storyBounds = {
  x: 18,
  y: 120,
  width: 864,
  height: 360,
};

const lead = placeImage({
  storyBounds,
  columnCount: 6,
  columnGap: 14,
  imageSettings: {
    imageEnabled: true,
    imageAlignment: "top-right",
    imageColumnSpan: 3,
    imageHeight: 180,
    imageHeightMode: "auto",
    imageHeightPreset: "medium",
    imageHeightProtection: true,
    autoSizeImage: true,
    imageWrapMode: "newspaper",
  },
});

assert(lead.imageRect !== null, "enabled image must produce a rectangle");
assert(lead.wrapRect !== null, "newspaper wrap must produce a wrap rectangle");
assert(lead.imageRect!.x > storyBounds.x, "right image must move to right columns");
assert(lead.imageRect!.width < storyBounds.width, "right image must not occupy full story width");
assert(lead.imageRect!.height === 180, "image height must come from story setting");
assert(lead.imageRect!.y === storyBounds.y, "top-right image must align to story top");

const top = placeImage({
  storyBounds,
  columnCount: 2,
  columnGap: 14,
  imageSettings: {
    imageEnabled: true,
    imageAlignment: "top-left",
    imageColumnSpan: 2,
    imageHeight: 72,
    imageHeightMode: "auto",
    imageHeightPreset: "tiny",
    imageHeightProtection: true,
    autoSizeImage: true,
    imageWrapMode: "rectangular",
  },
});

assert(top.imageRect?.y === storyBounds.y, "top image must align to story top");
assert(top.imageRect?.x === storyBounds.x, "top-left image must align to first column");
assert(top.imageRect?.height === 72, "top image height must remain shallow");

const disabled = placeImage({
  storyBounds,
  columnCount: 3,
  columnGap: 14,
  imageSettings: {
    imageEnabled: false,
    imageAlignment: "right",
    imageColumnSpan: 2,
    imageHeight: 120,
    imageHeightMode: "fixed",
    imageHeightPreset: "small",
    imageHeightProtection: true,
    autoSizeImage: true,
    imageWrapMode: "newspaper",
  },
});

assert(disabled.imageRect === null, "disabled image must not produce image rectangle");
assert(disabled.wrapRect === null, "disabled image must not produce wrap rectangle");

const noWrap = placeImage({
  storyBounds,
  columnCount: 3,
  columnGap: 14,
  imageSettings: {
    imageEnabled: true,
    imageAlignment: "left",
    imageColumnSpan: 1,
    imageHeight: 100,
    imageHeightMode: "fixed",
    imageHeightPreset: "custom",
    imageHeightProtection: true,
    autoSizeImage: true,
    imageWrapMode: "none",
  },
});

assert(noWrap.imageRect !== null, "none wrap image should still render");
assert(noWrap.wrapRect === null, "none wrap mode must not create a wrap rectangle");

// --- picture-in-frame zoom/slide (computeImageDrawRect) --------------------
const frame = { x: 40, y: 60, width: 200, height: 100 };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

const identity = computeImageDrawRect(frame, { x: 0, y: 0, zoom: 1 });
assert(
  near(identity.x, frame.x) && near(identity.y, frame.y) && near(identity.width, frame.width) && near(identity.height, frame.height),
  "identity crop must paint the bitmap exactly over the frame (the pre-feature behaviour)",
);
const noCrop = computeImageDrawRect(frame, undefined);
assert(near(noCrop.width, frame.width) && near(noCrop.x, frame.x), "missing crop must behave as identity");

const zoomed = computeImageDrawRect(frame, { x: 0, y: 0, zoom: 2 });
assert(near(zoomed.width, 400) && near(zoomed.height, 200), "zoom scales the draw rect by the zoom factor");
assert(near(zoomed.x, frame.x - 100) && near(zoomed.y, frame.y - 50), "zoom is about the frame centre");

const slid = computeImageDrawRect(frame, { x: 60, y: -30, zoom: 2 });
assert(near(slid.x, zoomed.x + 60) && near(slid.y, zoomed.y - 30), "x / y slide the zoomed picture");

const clampedPan = normalizeImageCropTransform(frame, { x: 999, y: -999, zoom: 2 });
assert(near(clampedPan.x, 100) && near(clampedPan.y, -50), "pan is clamped so the frame stays fully covered");
const clampedZoom = normalizeImageCropTransform(frame, { x: 30, y: 0, zoom: 0.4 });
assert(clampedZoom.zoom === 1 && clampedZoom.x === 0, "zoom below 1 is raised to 1 and its pan collapses to 0");
assert(normalizeImageCropTransform(frame, { zoom: 40 }).zoom === 4, "zoom is capped");
assert(normalizeImageCropTransform(frame, { zoom: Number.NaN, x: Number.NaN }).zoom === 1, "non-finite crop values fall back to identity");

const roundTrip = cropFromImageDrawRect(frame, slid);
assert(near(roundTrip.zoom, 2) && near(roundTrip.x, 60) && near(roundTrip.y, -30), "cropFromImageDrawRect inverts computeImageDrawRect");

console.info("ImagePlacementTests passed");
