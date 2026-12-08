/**
 * computeImageDrawRect
 *
 * The photo's *frame* (position/size inside the article box, and the text
 * wrap around it) is fixed by the composer. What the reader adjusts is the
 * picture *inside* that frame: zoom it up and slide it around, with the
 * frame acting as a window that clips the overflow.
 *
 * This is the one place that turns a story's `imageCrop` (x / y / zoom) into
 * the rectangle the bitmap is actually painted into. It must be used by every
 * renderer that draws a story photo -- Konva preview (ArticleBox), the
 * offscreen canvas export (EditorCanvas) and the PDF (PrintPDFEngine) -- so
 * the picture the publisher lines up on screen is the picture that prints.
 *
 * Identity crop (zoom 1, no offset) paints the bitmap exactly over the frame,
 * which is what every renderer did before this existed.
 */

export type ImageFrameRect = { x: number; y: number; width: number; height: number };

export type ImageCropTransform = { x: number; y: number; zoom: number };

/** Below 1 the picture no longer covers its frame and white shows through. */
export const MIN_IMAGE_CROP_ZOOM = 1;
export const MAX_IMAGE_CROP_ZOOM = 4;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const finiteOr = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/**
 * Bring a stored crop into the range the renderers accept: zoom within
 * [MIN, MAX] and the pan offset small enough that the frame stays fully
 * covered -- a zoomed picture may be slid, but never far enough to open a
 * gap along any edge.
 */
export const normalizeImageCropTransform = (
  frame: ImageFrameRect,
  crop: Partial<ImageCropTransform> | null | undefined,
): ImageCropTransform => {
  const zoom = clamp(finiteOr(crop?.zoom, 1), MIN_IMAGE_CROP_ZOOM, MAX_IMAGE_CROP_ZOOM);
  const maxOffsetX = Math.max(0, (frame.width * zoom - frame.width) / 2);
  const maxOffsetY = Math.max(0, (frame.height * zoom - frame.height) / 2);

  return {
    zoom,
    x: clamp(finiteOr(crop?.x, 0), -maxOffsetX, maxOffsetX),
    y: clamp(finiteOr(crop?.y, 0), -maxOffsetY, maxOffsetY),
  };
};

export const isIdentityImageCrop = (crop: Partial<ImageCropTransform> | null | undefined) =>
  !crop || ((crop.zoom ?? 1) === 1 && (crop.x ?? 0) === 0 && (crop.y ?? 0) === 0);

/**
 * The rectangle to paint the whole bitmap into, in the same coordinate space
 * as `frame`. Zoom scales about the frame's centre; x / y then slide the
 * scaled picture. Callers clip to `frame` before drawing.
 */
export const computeImageDrawRect = (
  frame: ImageFrameRect,
  crop: Partial<ImageCropTransform> | null | undefined,
): ImageFrameRect => {
  const safe = normalizeImageCropTransform(frame, crop);
  const width = frame.width * safe.zoom;
  const height = frame.height * safe.zoom;

  return {
    x: frame.x + (frame.width - width) / 2 + safe.x,
    y: frame.y + (frame.height - height) / 2 + safe.y,
    width,
    height,
  };
};

/**
 * Inverse of computeImageDrawRect: given where the user has dragged the
 * picture's rectangle to, recover the crop that reproduces it (after the
 * same normalisation the renderers apply).
 */
export const cropFromImageDrawRect = (frame: ImageFrameRect, drawRect: ImageFrameRect): ImageCropTransform => {
  const zoom = frame.width > 0 ? drawRect.width / frame.width : 1;
  const x = drawRect.x - (frame.x + (frame.width - drawRect.width) / 2);
  const y = drawRect.y - (frame.y + (frame.height - drawRect.height) / 2);

  return normalizeImageCropTransform(frame, { x, y, zoom });
};
