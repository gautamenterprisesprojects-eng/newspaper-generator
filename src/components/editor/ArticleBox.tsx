"use client";
import {measurePaintText} from "@/lib/editor/paintTextMeasure";
import {maskInlineInk} from "@/lib/editor/composedText";
import {useInlinePreview} from "@/lib/editor/inlinePreview";
import {traceShape,type SandboxShape} from "@/lib/sandbox/shapeGeometry";
import {roundedHeadlineBackground,type HeadlineBackgroundPaint} from "@/lib/sandbox/roundedHeadlineBackground";
import {unscaleRegionLine} from "@/lib/sandbox/regionTransforms";

import { ReferenceImageOverrides } from "./ReferenceImageOverrides";
import { getReferenceObjectBounds } from "@/engines/ReferenceEditing/ReferenceEditingSelection";
import { isReferenceLayout, referenceImageKey, referenceMinimumSize } from "@/engines/ReferenceEditing/ReferenceEditingModel";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type Konva from "konva";
import { Circle, Group, Image as KonvaImage, Line, Rect, Shape, Text } from "react-konva";
import type {
  ArticleBoxModel,
  ArticleData,
  ArticleLayout,
  ArticleLayoutTextBlock,
  ArticleLayoutTextLine,
  ArticleTextStyle,
  EditorObjectType,
  EditorSelectionBounds,
  Point,
  ResizeHandle,
  Size,
  StoryImageCropSettings,
} from "@/types/editor";
import type { PerformanceProfiler } from "@/engines/PerformanceProfiler/PerformanceProfilerEngine";
import type { LiveResizeHandle, LiveResizePointer } from "@/engines/LayoutTransactionEngine/LiveResizeController";
import { layoutFrameTextBlock } from "@/engines/FrameLayout/FrameLayoutEngine";
import {
  snapFrameDrag,
  snapFrameResize,
} from "@/engines/FrameLayout/FrameLayoutInteractionEngine";
import type {
  FrameLayoutContext,
  FrameLayoutPreview,
  FrameLayoutRect,
} from "@/engines/FrameLayout/FrameLayoutInteractionTypes";
import { getNewspaperFontStack } from "@/engines/FontManager/FontManagerEngine";
import { createCanvasFontString } from "@/engines/TypographyEngine/TextMeasure";
import { isYouthUpdatePortalSession } from "@/engines/MasterPage/YouthUpdateConfig";
import {
  computeImageDrawRect,
  cropFromImageDrawRect,
  normalizeImageCropTransform,
  type ImageCropTransform,
  type ImageFrameRect,
} from "@/engines/ImagePlacement/computeImageDrawRect";
import { useEditorStore } from "@/store/editorStore";
import { FactBox } from "./FactBox";
import { PullQuote } from "./PullQuote";
import { BhopalPage2StoryContent } from "./BhopalPage2Artwork";
import { SwadeshPage3StoryContent } from "./SwadeshPage3Artwork";
import { SwadeshPage5StoryContent } from "./SwadeshPage5Artwork";
import { SwadeshPage6StoryContent } from "./SwadeshPage6Artwork";
import { SwadeshPage1StoryContent } from "./SwadeshPage1Artwork";
import { ShabdPage2StoryContent } from "./ShabdPage2Artwork";
import { ShabdPage3StoryContent } from "./ShabdPage3Artwork";
import { ShabdPage4StoryContent } from "./ShabdPage4Artwork";
import { ShabdPage5StoryContent } from "./ShabdPage5Artwork";
import { ShabdPage6StoryContent } from "./ShabdPage6Artwork";
import { ShabdPage7StoryContent } from "./ShabdPage7Artwork";
import { ShabdPage8StoryContent } from "./ShabdPage8Artwork";
import { ShabdPage1StoryContent } from "./ShabdPage1Artwork";
import { SwadeshPage8StoryContent } from "./SwadeshPage8Artwork";
import { SwadeshPage7StoryContent } from "./SwadeshPage7Artwork";
import { SwadeshPage4StoryContent } from "./SwadeshPage4Artwork";

const HANDLE_SIZE = 10;
const MIN_SIZE: Size = {
  width: 180,
  height: 240,
};

const performanceNow = () =>
  typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();

const handleCursors: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  e: "ew-resize",
  se: "nwse-resize",
  s: "ns-resize",
  sw: "nesw-resize",
  w: "ew-resize",
};

const handleGeometryRules: Record<
  ResizeHandle,
  {
    canModifyX: boolean;
    canModifyY: boolean;
    canModifyWidth: boolean;
    canModifyHeight: boolean;
  }
> = {
  nw: { canModifyX: true, canModifyY: true, canModifyWidth: true, canModifyHeight: true },
  n: { canModifyX: false, canModifyY: true, canModifyWidth: false, canModifyHeight: true },
  ne: { canModifyX: false, canModifyY: true, canModifyWidth: true, canModifyHeight: true },
  e: { canModifyX: false, canModifyY: false, canModifyWidth: true, canModifyHeight: false },
  se: { canModifyX: false, canModifyY: false, canModifyWidth: true, canModifyHeight: true },
  s: { canModifyX: false, canModifyY: false, canModifyWidth: false, canModifyHeight: true },
  sw: { canModifyX: true, canModifyY: false, canModifyWidth: true, canModifyHeight: true },
  w: { canModifyX: true, canModifyY: false, canModifyWidth: true, canModifyHeight: false },
};

type ArticleBoxProps = {
  articleBox: ArticleBoxModel & { imageCrop?: StoryImageCropSettings };
  layout: ArticleLayout;
  selected: boolean;
  selectedObjectType: EditorObjectType;
  selectedParagraphIndex?: number;
  priorityLabel?: string;
  showPriorityLabel?: boolean;
  showCompositionOverlays?: boolean;
  bodyRendererMode?: "line" | "segmented";
  contentMode?: boolean;
  interactionEnabled?: boolean;
  /**
   * Whether this box may be moved or resized by dragging.
   *
   * Separate from interactionEnabled on purpose. That flag makes the box
   * completely inert -- it also gates click, tap, context menu and the whole
   * selectable-objects layer, which is where the double-tap-to-edit handlers
   * live. On a phone the box must stay fully interactive (tap to select,
   * double-tap to edit) while being pinned in place, because a stray touch
   * while scrolling was dragging stories out of position.
   */
  boxDragEnabled?: boolean;
  frameLayoutContext?: FrameLayoutContext;
  renderProfiler?: PerformanceProfiler;
  imageSource?: string;
  skyboxTeaser?: ArticleData["skyboxTeaser"];
  smartLayoutEnabled?: boolean;
  onSelect: (additive?: boolean) => void;
  onSelectObject: (objectType: EditorObjectType, bounds: EditorSelectionBounds, additive?: boolean) => void;
  onSelectParagraph?: (paragraphIndex: number, bounds: EditorSelectionBounds) => void;
  onEditObject: (objectType: EditorObjectType, bounds: EditorSelectionBounds, click?:{x:number;y:number;pointerId?:number}) => void;
  onContextMenu: (clientX: number, clientY: number) => void;
  onRequestImageReplace?: (clientX: number, clientY: number) => void;
  /**
   * The publisher zoomed/slid the picture inside its (unchanged) frame.
   * Fired once, on release; the drag itself is previewed locally.
   */
  onImageCropChange?: (crop: ImageCropTransform) => void;
  onMove: (position: Point) => void;
  onResize: (articleBox: ArticleBoxModel) => void;
  onBeginLiveMove?: (articleBox: ArticleBoxModel, pointer: LiveResizePointer) => void;
  onUpdateLiveMove?: (pointer: LiveResizePointer) => void;
  onEndLiveMove?: () => void;
  onCancelLiveMove?: () => void;
  onBeginLiveResize?: (
    articleBox: ArticleBoxModel,
    handle: LiveResizeHandle,
    pointer: LiveResizePointer,
  ) => void;
  onUpdateLiveResize?: (pointer: LiveResizePointer) => void;
  onEndLiveResize?: () => void;
  onCancelLiveResize?: () => void;
};

const RemoteStoryImage = memo(function RemoteStoryImage({
  source,
  x,
  y,
  width,
  height,
  opacity = 1,
  crop,
  pictureRef,
  shape,
}: {
  source: string;
  shape?: SandboxShape;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  /** Zoom/offset of the picture inside the frame; omitted = fill the frame. */
  crop?: Partial<ImageCropTransform> | null;
  /** The painted bitmap node, for the handle drag to move without a React render. */
  pictureRef?: (node: Konva.Image | null) => void;
}) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!source) {
      setImage(null);
      return;
    }

    let active = true;
    const nextImage = new window.Image();
    nextImage.crossOrigin = "anonymous";
    nextImage.onload = () => {
      if (active) {
        setImage(nextImage);
      }
    };
    nextImage.onerror = () => {
      if (active) {
        setImage(null);
      }
    };
    nextImage.src = source;

    return () => {
      active = false;
    };
  }, [source]);

  if (!image) {
    return null;
  }

  // The frame is a window over the bitmap: text geometry stays fixed, the
  // picture inside may be zoomed/slid (story.imageCrop) and is clipped to the
  // frame. Same maths as the canvas export and the PDF (computeImageDrawRect).
  const drawRect = computeImageDrawRect({ x, y, width, height }, crop);

  return (
    <Group
      {...(shape&&shape.mode!=="rectangle"?{clipFunc:(ctx:Konva.Context)=>traceShape((ctx as unknown as {_context:CanvasRenderingContext2D})._context,{x,y,width,height},shape)}:{clipX:x,clipY:y,clipWidth:width,clipHeight:height})}
      listening={false}
    >
      <KonvaImage
        ref={pictureRef}
        image={image}
        {...(shape&&shape.mode!=="rectangle"?{crop:(()=>{const w=Math.min(image.naturalWidth,image.naturalHeight*width/height),h=w*height/width;return{x:(image.naturalWidth-w)/2,y:(image.naturalHeight-h)/2,width:w,height:h};})()}:{} )}
        x={drawRect.x}
        y={drawRect.y}
        width={drawRect.width}
        height={drawRect.height}
        opacity={opacity}
        listening={false}
      />
    </Group>
  );
});

type ImageCropDragSession = {
  handle: ResizeHandle | "pan";
  startDrawRect: ImageFrameRect;
  startPointer: Point;
};

/**
 * Where the picture's rectangle ends up when `handle` is dragged by `delta`.
 * Zoom is always uniform (the frame's aspect is the picture's aspect, so a
 * non-uniform drag would distort it); the edge or corner opposite the handle
 * stays put, so the picture grows away from it -- the natural "pull this
 * corner out" gesture. normalizeImageCropTransform then keeps the frame fully
 * covered.
 */
const resizeImageDrawRect = (
  handle: ResizeHandle,
  frame: ImageFrameRect,
  start: ImageFrameRect,
  delta: Point,
): ImageFrameRect => {
  const rule = handleGeometryRules[handle];
  const startZoom = frame.width > 0 ? start.width / frame.width : 1;
  const widthRatio = rule.canModifyWidth
    ? (start.width + (rule.canModifyX ? -delta.x : delta.x)) / frame.width
    : null;
  const heightRatio = rule.canModifyHeight
    ? (start.height + (rule.canModifyY ? -delta.y : delta.y)) / frame.height
    : null;
  const candidates = [widthRatio, heightRatio].filter((value): value is number => value !== null);
  const zoom = candidates.length > 0 ? Math.max(...candidates) : startZoom;
  const safeZoom = normalizeImageCropTransform(frame, { zoom }).zoom;
  const width = frame.width * safeZoom;
  const height = frame.height * safeZoom;
  const anchorX = rule.canModifyX ? start.x + start.width : start.x;
  const anchorY = rule.canModifyY ? start.y + start.height : start.y;

  return {
    x: rule.canModifyWidth ? (rule.canModifyX ? anchorX - width : anchorX) : start.x + (start.width - width) / 2,
    y: rule.canModifyHeight ? (rule.canModifyY ? anchorY - height : anchorY) : start.y + (start.height - height) / 2,
    width,
    height,
  };
};

/**
 * Every mounted ArticleBox's root Konva group, by story id. While a photo
 * handle is held, the boxes that are NOT being edited are rasterised once
 * (Konva `cache()`) so each repaint of the layer -- which Konva always does
 * for the whole layer -- blits their bitmaps instead of re-shaping and
 * re-filling every line of Devanagari body copy. On release every cache is
 * cleared, so the steady-state rendering is exactly what it always was: the
 * cache exists only between pointer-down and pointer-up.
 */
const articleBoxGroupRegistry = new Map<string, Konva.Group>();
let interactionCacheOwner: string | null = null;
const INTERACTION_CACHE_MAX_PIXEL_RATIO = 2.5;

const beginInteractionCache = (ownerStoryId: string) => {
  interactionCacheOwner = ownerStoryId;
  const devicePixelRatio = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  articleBoxGroupRegistry.forEach((group, storyId) => {
    if (storyId === ownerStoryId || group.isCached()) {
      return;
    }
    // Rasterise at the on-screen scale so the bitmap is as crisp as the live
    // drawing; capped so a deep zoom cannot allocate enormous offscreen
    // canvases (the trade at that zoom is a slightly soft neighbour while the
    // handle is held, never afterwards).
    const scale = group.getAbsoluteScale().x * devicePixelRatio;
    try {
      group.cache({ pixelRatio: Math.min(INTERACTION_CACHE_MAX_PIXEL_RATIO, Math.max(1, scale)) });
    } catch {
      // A box with nothing drawable yet (zero-size) cannot be cached; it is
      // simply drawn live like before.
    }
  });
};

const endInteractionCache = () => {
  interactionCacheOwner = null;
  articleBoxGroupRegistry.forEach((group) => {
    if (group.isCached()) {
      group.clearCache();
    }
  });
};

type ResizeSession = {
  handle: ResizeHandle;
  startArticleBox: ArticleBoxModel;
  startPointer: Point;
};

type FrameInteractionMode = "drag" | "resize";

type FrameInteractionState = {
  mode: FrameInteractionMode;
  preview: FrameLayoutPreview;
};

const setCursor = (stage: Konva.Stage | null, cursor: string) => {
  if (!stage) {
    return;
  }

  stage.container().style.cursor = cursor;
};

const getHandlePosition = (handle: ResizeHandle, articleBox: ArticleBoxModel): Point => {
  const centerX = articleBox.width / 2;
  const centerY = articleBox.height / 2;

  const positions: Record<ResizeHandle, Point> = {
    nw: { x: 0, y: 0 },
    n: { x: centerX, y: 0 },
    ne: { x: articleBox.width, y: 0 },
    e: { x: articleBox.width, y: centerY },
    se: { x: articleBox.width, y: articleBox.height },
    s: { x: centerX, y: articleBox.height },
    sw: { x: 0, y: articleBox.height },
    w: { x: 0, y: centerY },
  };

  return positions[handle];
};

const getPointerInPageCoordinates = (node: Konva.Node): Point | null => {
  const stage = node.getStage();
  const pageGroup = node.getParent()?.getParent();
  const pointer = stage?.getPointerPosition();

  if (!pageGroup || !pointer) {
    return null;
  }

  return pageGroup.getAbsoluteTransform().copy().invert().point(pointer);
};

/**
 * Where to open the Replace Image popup for a clicked photo: just below the
 * frame's bottom-left corner, in client coordinates. Opening it under the
 * pointer (the old behaviour) parked the menu right on top of the picture's
 * bottom-right zoom handles, so the very first thing a user tried to drag
 * was the menu instead. The popup itself adds a small +8/+8 offset.
 */
const getImagePopupAnchor = (node: Konva.Node, fallback: Point): Point => {
  const stage = node.getStage();
  if (!stage) {
    return fallback;
  }
  const frame = node.getClientRect();
  const container = stage.container().getBoundingClientRect();
  const menuWidth = 190;
  const menuHeight = 96;
  const left = container.left + frame.x;
  const bottom = container.top + frame.y + frame.height;
  const x = Math.max(8, Math.min(left, window.innerWidth - menuWidth));
  const y =
    bottom + 14 + menuHeight > window.innerHeight
      ? Math.max(8, container.top + frame.y - menuHeight - 14)
      : bottom + 14;
  return { x, y };
};

const resizeFromHandle = (
  handle: ResizeHandle,
  startArticleBox: ArticleBoxModel,
  delta: Point,
): ArticleBoxModel => {
  const minimum = referenceMinimumSize(startArticleBox);
  const rule = handleGeometryRules[handle];
  const nextArticleBox = { ...startArticleBox };

  if (rule.canModifyWidth && !rule.canModifyX) {
    nextArticleBox.width = Math.max(minimum.width, startArticleBox.width + delta.x);
  }

  if (rule.canModifyHeight && !rule.canModifyY) {
    nextArticleBox.height = Math.max(minimum.height, startArticleBox.height + delta.y);
  }

  if (rule.canModifyX) {
    const width = Math.max(minimum.width, startArticleBox.width - delta.x);
    nextArticleBox.x = startArticleBox.x + startArticleBox.width - width;
    nextArticleBox.width = width;
  }

  if (rule.canModifyY) {
    const height = Math.max(minimum.height, startArticleBox.height - delta.y);
    nextArticleBox.y = startArticleBox.y + startArticleBox.height - height;
    nextArticleBox.height = height;
  }

  return nextArticleBox;
};

const toFrameLayoutRect = (articleBox: ArticleBoxModel, id: string): FrameLayoutRect => ({
  id,
  x: articleBox.x,
  y: articleBox.y,
  width: articleBox.width,
  height: articleBox.height,
});

const getHighlightPadding = (fontSize: number) => ({
  x: Math.min(5, Math.max(3, fontSize * 0.24)),
  y: Math.min(3, Math.max(2, fontSize * 0.13)),
  radius: 2,
});

const sanitizeRenderedText = (text: string) =>
  text
    .replace(/_*BYLINE[\s_-]*DOT_*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const BODY_CANVAS_BASELINE_RATIO = 0.78;
const DEBUG_BODY_TYPOGRAPHY =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_DEBUG_BODY_TYPOGRAPHY === "true";
const DEBUG_HEADLINE_PIPELINE =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_DEBUG_HEADLINE_PIPELINE === "true";

const defaultImageShapePoints = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

const starImageShapePoints = Array.from({ length: 10 }).map((_, index) => {
  const angle = -Math.PI / 2 + (index * Math.PI) / 5;
  const radius = index % 2 === 0 ? 0.5 : 0.22;

  return {
    x: 0.5 + Math.cos(angle) * radius,
    y: 0.5 + Math.sin(angle) * radius,
  };
});

const heartImageShapePoints = [
  { x: 0.5, y: 0.95 },
  { x: 0.08, y: 0.58 },
  { x: 0.05, y: 0.22 },
  { x: 0.26, y: 0.08 },
  { x: 0.5, y: 0.28 },
  { x: 0.74, y: 0.08 },
  { x: 0.95, y: 0.22 },
  { x: 0.92, y: 0.58 },
];

const polygonImageShapePoints = [
  { x: 0.5, y: 0 },
  { x: 1, y: 0.35 },
  { x: 0.82, y: 1 },
  { x: 0.18, y: 1 },
  { x: 0, y: 0.35 },
];

const getImageShapePoints = (image: ArticleLayout["image"]) => {
  if (!image) {
    return defaultImageShapePoints;
  }

  if (image.shapePoints?.length) {
    return image.shapePoints;
  }

  if (image.shapeType === "star") {
    return starImageShapePoints;
  }

  if (image.shapeType === "heart") {
    return heartImageShapePoints;
  }

  if (image.shapeType === "polygon" || image.shapeType === "custom-path") {
    return polygonImageShapePoints;
  }

  return defaultImageShapePoints;
};

const renderImageShapePath = (
  context: Konva.Context,
  image: NonNullable<ArticleLayout["image"]>,
) => {
  if(image.sandboxShape){traceShape((context as unknown as {_context:CanvasRenderingContext2D})._context,image,image.sandboxShape);return;}
  const nativeContext = (
    context as unknown as {
      _context?: CanvasRenderingContext2D;
    }
  )._context;

  if (image.shapeType === "ellipse" && nativeContext) {
    nativeContext.beginPath();
    nativeContext.ellipse(
      image.x + image.width / 2,
      image.y + image.height / 2,
      image.width / 2,
      image.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    return;
  }

  const points = getImageShapePoints(image);
  context.beginPath();
  points.forEach((point, index) => {
    const x = image.x + point.x * image.width;
    const y = image.y + point.y * image.height;

    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.closePath();
};

// Per-line word widths for justified body copy, measured once per layout line
// instead of on every canvas draw. A Konva layer repaints every node whenever
// anything on it changes (a hover, a handle drag), and measureText for every
// word of every story was the single largest cost of each repaint. Keyed by
// the line object itself and by a font generation.
//
// The generation is NOT event-driven: the composer hands the same line objects
// back across renders, so an entry can date from the very first paint, before
// the Devanagari face was in use -- and document.fonts fires no `loadingdone`
// for a face the FontManager adds after loading it itself. Instead every
// column paint measures one sentinel string in its font and compares it with
// the width recorded for that font; the moment the metrics move (fallback face
// swapped for the real one, or any later font change) the generation advances
// and every cached width is re-measured.
const bodyLineWordWidthCache = new WeakMap<
  ArticleLayoutTextLine,
  { font: string; letterSpacing: number; generation: number; words: string[]; widths: number[] }
>();
let bodyLineFontGeneration = 0;
const FONT_METRICS_SENTINEL = "मानसून की समीक्षा Mgq";
const fontMetricsFingerprints = new Map<string, number>();

const refreshFontMetricsGeneration = (nativeContext: CanvasRenderingContext2D, font: string) => {
  const width = nativeContext.measureText(FONT_METRICS_SENTINEL).width;
  const previous = fontMetricsFingerprints.get(font);
  if (previous === undefined) {
    fontMetricsFingerprints.set(font, width);
    return;
  }
  if (previous !== width) {
    fontMetricsFingerprints.set(font, width);
    bodyLineFontGeneration += 1;
  }
};

const getJustifiedWordWidths = (
  nativeContext: CanvasRenderingContext2D,
  line: ArticleLayoutTextLine,
  font: string,
  letterSpacing: number,
) => {
  const cached = bodyLineWordWidthCache.get(line);
  if (
    cached &&
    cached.font === font &&
    cached.letterSpacing === letterSpacing &&
    cached.generation === bodyLineFontGeneration
  ) {
    return cached;
  }
  const words = line.text.trim().split(/\s+/u).filter(Boolean);
  const widths = words.map((word) => measurePaintText(nativeContext,word));
  const entry = { font, letterSpacing, generation: bodyLineFontGeneration, words, widths };
  bodyLineWordWidthCache.set(line, entry);
  return entry;
};

/**
 * Canvas state the body painter has already applied. A whole column is drawn
 * inside one Konva Shape, so lines can share font / fill / alpha / tracking
 * and only pay for a `ctx.font =` when the style actually changes. Setting the
 * font inside a save()/restore() pair is ~5x the cost of setting it outside
 * one (restore has to re-resolve it), which is why this painter never wraps a
 * font change in save/restore -- save/restore is reserved for the scaled
 * fallbacks, where the font is already in place.
 */
type BodyPaintState = { font: string; fill: string; alpha: number; letterSpacing: number };

const createBodyPaintState = (): BodyPaintState => ({ font: "", fill: "", alpha: -1, letterSpacing: 0 });

const canvasFontStringCache = new Map<string, string>();
const getCanvasFontString = (family: string, size: number, style: string) => {
  const key = `${style}|${size}|${family}`;
  let font = canvasFontStringCache.get(key);
  if (!font) {
    font = createCanvasFontString(family, size, style);
    canvasFontStringCache.set(key, font);
  }
  return font;
};

const applyBodyPaintState = (
  nativeContext: CanvasRenderingContext2D,
  state: BodyPaintState,
  style: ArticleTextStyle,
) => {
  // The composer wraps this copy with the style's tracking applied, so the
  // renderer has to measure and draw with the same tracking or the two
  // disagree about how wide a line is. With negative tracking (the Youth
  // UPDATE English body carries some) the words measured wider here than the
  // composer had budgeted, the justification gap clamped to zero, and the
  // words printed touching each other. Applied before the font so the
  // metrics fingerprint below is taken under the same tracking it is keyed by.
  const letterSpacing = style.letterSpacing ?? 0;
  if (state.letterSpacing !== letterSpacing) {
    (nativeContext as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
    state.letterSpacing = letterSpacing;
  }
  const font = getCanvasFontString(style.fontFamily, style.fontSize, style.fontStyle ?? "normal");
  if (state.font !== font) {
    nativeContext.font = font;
    state.font = font;
    refreshFontMetricsGeneration(nativeContext, `${font}|${letterSpacing}`);
  }
  if (state.fill !== style.fill) {
    nativeContext.fillStyle = style.fill;
    state.fill = style.fill;
  }
  const alpha = style.opacity ?? 1;
  if (state.alpha !== alpha) {
    nativeContext.globalAlpha = alpha;
    state.alpha = alpha;
  }
  return font;
};

/**
 * Paints one body line with the context already translated to the line's
 * origin. textAlign / textBaseline / direction are set once per column by
 * the caller; everything else goes through `state`.
 */
const drawBodyLine = (
  nativeContext: CanvasRenderingContext2D,
  line: ArticleLayoutTextLine,
  state: BodyPaintState,
) => {
  const drawStyle = line.segments?.[0]?.style ?? line.style;
  const lineAlign = line.style?.align ?? drawStyle?.align ?? "left";

  if (lineAlign === "justify" && line.justify && (!line.segments || line.segments.length === 0)) {
    const canvasFont = applyBodyPaintState(nativeContext, state, drawStyle);
    const { words, widths: wordWidths } = getJustifiedWordWidths(
      nativeContext,
      line,
      canvasFont,
      drawStyle.letterSpacing ?? 0,
    );

    if (words.length > 1) {
      const totalWordWidth = wordWidths.reduce((sum, width) => sum + width, 0);
      // Bound the LINE, not just the gap.
      //
      // Clamping only the gap at 0 stops words overlapping but does nothing to
      // stop the cursor: when the words measure wider here than the composer
      // budgeted, each one still draws at its full width and the last of them
      // prints past `line.width`, across the gutter and into the next column.
      // Hyphenation cannot prevent this -- it runs at wrap time, and by here
      // the composer has already decided the line fits.
      //
      // Condensing to the measure makes the overflow structurally impossible
      // whatever the size of the disagreement. scaleX is the same lever the
      // kicker fitter and the body condenser already use, and both renderers
      // honour it, so this changes no other behaviour: with no overshoot the
      // factor is exactly 1 and the drawing below is byte-for-byte what it was.
      const lineScaleX =
        totalWordWidth > line.width && totalWordWidth > 0 ? line.width / totalWordWidth : 1;
      const justifyWidth = lineScaleX < 1 ? totalWordWidth : line.width;
      const gap = Math.max(0, (justifyWidth - totalWordWidth) / (words.length - 1));
      let cursor = 0;
      const baselineY = drawStyle.fontSize * BODY_CANVAS_BASELINE_RATIO;

      if (lineScaleX < 1) {
        nativeContext.save();
        nativeContext.scale(lineScaleX, 1);
      }
      words.forEach((word, index) => {
        nativeContext.fillText(word, cursor, baselineY);
        cursor += wordWidths[index] + gap;
      });
      if (lineScaleX < 1) {
        nativeContext.restore();
      }
      return;
    }
  }

  const segments = line.segments && line.segments.length > 0
    ? line.segments
    : [
        {
          x: line.x,
          y: line.y,
          width: line.width,
          height: line.height,
          text: line.text,
          style: line.style,
        },
      ];

  for (const segment of segments) {
    applyBodyPaintState(nativeContext, state, segment.style);
    const localX = segment.x - line.x;
    const localY = segment.y - line.y;

    // Same bound as the justified branch above, for the lines that never reach
    // it: an unjustified last line of a paragraph, or a single-word line, is
    // drawn here with no width limit, so an overshoot still crossed the gutter.
    const segmentBaselineY = localY + segment.style.fontSize * BODY_CANVAS_BASELINE_RATIO;
    const segmentTextWidth = measurePaintText(nativeContext,segment.text);
    if (segment.width > 0 && segmentTextWidth > segment.width) {
      nativeContext.save();
      nativeContext.translate(localX, 0);
      nativeContext.scale(segment.width / segmentTextWidth, 1);
      nativeContext.fillText(segment.text, 0, segmentBaselineY);
      nativeContext.restore();
    } else {
      nativeContext.fillText(segment.text, localX, segmentBaselineY);
    }

    if (segment.style.textDecoration === "underline") {
      const underlineY = localY + segment.style.fontSize * 1.08;
      nativeContext.beginPath();
      nativeContext.moveTo(localX, underlineY);
      nativeContext.lineTo(localX + segment.width, underlineY);
      nativeContext.lineWidth = Math.max(1, segment.style.fontSize * 0.06);
      nativeContext.strokeStyle = segment.style.fill;
      nativeContext.stroke();
    }
  }
};

/**
 * Paints every line of a body column in one pass: the line-highlight
 * backgrounds and the text, each line translated to its own origin exactly as
 * the former one-Shape-per-line nodes were. One Konva node per column instead
 * of two per line keeps the layer repaint (which Konva does for the whole
 * layer on any change) proportional to columns, not lines.
 */
const drawBodyColumn = (
  nativeContext: CanvasRenderingContext2D,
  column: ArticleLayout["body"]["columns"][number],
  origin: Point,
) => {
  const state = createBodyPaintState();
  nativeContext.textAlign = "left";
  nativeContext.textBaseline = "alphabetic";
  nativeContext.direction = "ltr";
  // Lines are positioned by resetting to the column's base transform and
  // translating -- deliberately NOT save()/restore() per line: restore would
  // also roll back the font / fill / alpha set for the previous line while
  // `state` still believed them applied, and every later line would paint in
  // the canvas default font.
  const base = nativeContext.getTransform();

  for (const line of column.lines) {
    if (line.style.backgroundColor) {
      const padding = getHighlightPadding(line.style.fontSize);
      const x = line.x - padding.x - origin.x;
      const y = line.y - padding.y / 2 - origin.y;
      const width = line.width + padding.x * 2;
      const height = line.height + padding.y;
      nativeContext.save();
      nativeContext.globalAlpha = line.style.opacity ?? 1;
      nativeContext.fillStyle = line.style.backgroundColor;
      nativeContext.beginPath();
      if (typeof nativeContext.roundRect === "function") {
        nativeContext.roundRect(x, y, width, height, padding.radius);
      } else {
        nativeContext.rect(x, y, width, height);
      }
      nativeContext.fill();
      nativeContext.restore();
    }

    nativeContext.setTransform(base);
    nativeContext.translate(line.x - origin.x, line.y - origin.y);
    const regionScale=line.sandboxTextScaleX??1;
    if(regionScale!==1)nativeContext.scale(regionScale,1);
    drawBodyLine(nativeContext,regionScale===1?line:unscaleRegionLine(line,regionScale),state);
  }
  nativeContext.setTransform(base);
};

const toBounds =(block: ArticleLayoutTextBlock | null | undefined): EditorSelectionBounds | null => {
  if (!block) {
    return null;
  }

  const frameBounds = layoutFrameTextBlock(block).frameBounds;

  return {
    x: frameBounds?.x ?? block.x,
    y: frameBounds?.y ?? block.y,
    width: frameBounds?.width ?? block.width,
    height: frameBounds?.height ?? block.height,
  };
};

const combineBounds = (bounds: (EditorSelectionBounds | null | undefined)[]): EditorSelectionBounds | null => {
  const available = bounds.filter((bound): bound is EditorSelectionBounds => Boolean(bound));

  if (available.length === 0) {
    return null;
  }

  const left = Math.min(...available.map((bound) => bound.x));
  const top = Math.min(...available.map((bound) => bound.y));
  const right = Math.max(...available.map((bound) => bound.x + bound.width));
  const bottom = Math.max(...available.map((bound) => bound.y + bound.height));

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
};

const getSelectableObjectBounds = (layout: ArticleLayout): { type: EditorObjectType; bounds: EditorSelectionBounds }[] => {
  const referenceBounds = getReferenceObjectBounds(layout);
  if (referenceBounds) return referenceBounds;
  const entries: { type: EditorObjectType; bounds: EditorSelectionBounds | null }[] = [
    // The broad body hit region sits behind the individual text fields.
    { type: "body", bounds: layout.body ? { x: layout.body.x, y: layout.body.y, width: layout.body.width, height: layout.body.height } : null },
    // Photos win over the body; caption and other text targets win over photos.
    { type: "image", bounds: layout.image ? { x: layout.image.x, y: layout.image.y, width: layout.image.width, height: layout.image.height } : null },
    { type: "image", bounds: layout.editorialFloatImage ? { x: layout.editorialFloatImage.x, y: layout.editorialFloatImage.y, width: layout.editorialFloatImage.width, height: layout.editorialFloatImage.height } : null },
    { type: "kicker", bounds: layout.kicker ? { x: layout.kicker.x, y: layout.kicker.y, width: layout.kicker.width, height: layout.kicker.height } : null },
    { type: "strap", bounds: layout.strap ? { x: layout.strap.x, y: layout.strap.y, width: layout.strap.width, height: layout.strap.height } : null },
    { type: "headline", bounds: toBounds(layout.headline) },
    { type: "subheadline", bounds: toBounds(layout.subheadline) },
    { type: "byline", bounds: toBounds(layout.byline) },
    { type: "caption", bounds: toBounds(layout.caption?.textBlock) },
    { type: "credit", bounds: toBounds(layout.caption?.creditBlock) },
    { type: "source", bounds: toBounds(layout.caption?.sourceBlock) },
    { type: "factBox", bounds: layout.factBox ? { x: layout.factBox.x, y: layout.factBox.y, width: layout.factBox.width, height: layout.factBox.height } : null },
    { type: "factBoxHeading", bounds: toBounds(layout.factBox?.headline) },
    { type: "factBoxContent", bounds: combineBounds(layout.factBox?.bullets.map(toBounds) ?? []) },
    { type: "pullQuote", bounds: layout.pullQuote ? { x: layout.pullQuote.x, y: layout.pullQuote.y, width: layout.pullQuote.width, height: layout.pullQuote.height } : null },

  ];

  return entries.filter((entry): entry is { type: EditorObjectType; bounds: EditorSelectionBounds } =>
    Boolean(entry.bounds && entry.bounds.width > 0 && entry.bounds.height > 0),
  );
};

const renderTextBlock = (
  block: ArticleLayoutTextBlock,
  showCompositionOverlays = true,
  profiler?: PerformanceProfiler,
  stageName?: string,
  storyId?: string,
  backgroundPaint?: HeadlineBackgroundPaint,
) => {
  backgroundPaint??=block.sandboxBackground?.clip?{...block.sandboxBackground,clip:block.sandboxBackground.clip}:undefined;
  const startedAt = performanceNow();
  const frameLayout = layoutFrameTextBlock(block);
  const displayBlock = frameLayout.block;
  const frameBounds = frameLayout.frameBounds;
  const isDisplayDevanagariText = (text: string, style: ArticleTextStyle) =>
    /[\u0900-\u097F]/u.test(text) &&
    (style.fontSize >= 13 ||
      /\b(600|700|800|900|bold)\b/i.test(style.fontStyle ?? "") ||
      Boolean(style.backgroundColor && style.backgroundColor !== "transparent"));
  const getDisplayInkShiftY = (text: string, style: ArticleTextStyle) =>
    isDisplayDevanagariText(text, style)
      ? Math.min(4, Math.max(2, style.fontSize * 0.1))
      : 0;
  const clipBleed = Math.min(12, Math.max(5, displayBlock.style.fontSize * 0.24));
  const rendered = (
    <>
      {backgroundPaint ? <Group clipFunc={ctx=>traceShape((ctx as unknown as {_context:CanvasRenderingContext2D})._context,backgroundPaint.clip,{mode:"rounded",radius:backgroundPaint.clip.radius})}><Rect {...backgroundPaint.bounds} fill={backgroundPaint.fill??displayBlock.containerStyle?.containerBackgroundColor} opacity={backgroundPaint.opacity??displayBlock.containerStyle?.containerOpacity} cornerRadius={backgroundPaint.radius??0} listening={false} perfectDrawEnabled={false}/></Group> : null}
    <Group
      clipX={displayBlock.x}
      clipY={displayBlock.y - clipBleed}
      clipWidth={displayBlock.width}
      clipHeight={displayBlock.height + clipBleed * 2}
    >
      {displayBlock.containerStyle && frameBounds ? (
        <Rect
          x={frameBounds.x}
          y={frameBounds.y}
          width={frameBounds.width}
          height={frameBounds.height}
          fill={
            backgroundPaint || displayBlock.containerStyle.containerBackgroundColor === "transparent"
              ? undefined
              : displayBlock.containerStyle.containerBackgroundColor
          }
          opacity={displayBlock.containerStyle.containerOpacity}
          stroke={
            displayBlock.containerStyle.containerBorderWidth > 0
              ? displayBlock.containerStyle.containerBorderColor
              : undefined
          }
          strokeWidth={displayBlock.containerStyle.containerBorderWidth}
          dash={frameLayout.borderDash}
          cornerRadius={
            displayBlock.containerStyle.mode === "pill"
              ? frameBounds.height / 2
              : displayBlock.containerStyle.containerBorderRadius
          }
          listening={false}
        />
      ) : null}
      {displayBlock.lineBoxes.map((line, index) =>
        line.segments && line.segments.length > 0 ? (
          <Group key={`${line.text}-${index}`} x={line.x} y={line.y} scaleX={line.scaleX ?? 1}>
            {line.segments.map((segment, segmentIndex) =>
              segment.style.backgroundColor ? (
                (() => {
                  const padding = getHighlightPadding(segment.style.fontSize);

                  return (
                    <Rect
                      key={`${segment.text}-${index}-${segmentIndex}-background`}
                      x={segment.x - line.x - padding.x}
                      y={segment.y - line.y - padding.y / 2}
                      width={segment.width + padding.x * 2}
                      height={segment.height + padding.y}
                      fill={segment.style.backgroundColor}
                      opacity={segment.style.opacity}
                      cornerRadius={padding.radius}
                      listening={false}
                    />
                  );
                })()
              ) : null,
            )}
            {line.segments.map((segment, segmentIndex) =>
              segment.role === "byline-dot" ||
              segment.text.trim() === "\u2022" ||
              /_*BYLINE[\s_-]*DOT_*/i.test(segment.text.trim()) ? (
                <Circle
                  key={`${segment.text}-${index}-${segmentIndex}`}
                  x={segment.x - line.x + segment.width / 2}
                  y={segment.y - line.y + segment.height * 0.56}
                  radius={Math.max(1.8, segment.style.fontSize * 0.22)}
                  fill={segment.style.fill}
                  opacity={segment.style.opacity}
                  listening={false}
                />
              ) : (
                <Text
                  key={`${segment.text}-${index}-${segmentIndex}`}
                  x={segment.x - line.x}
                  y={segment.y - line.y + getDisplayInkShiftY(segment.text, segment.style)}
                  height={segment.height}
                  text={sanitizeRenderedText(segment.text)}
                  {...(segment.constrainWidth === false ? {} : { width: segment.width })}
                  {...segment.style}
                  opacity={segment.style.opacity}
                  textDecoration={segment.style.textDecoration}
                  wrap="none"
                  listening={false}
                  perfectDrawEnabled={false}
                />
              ),
            )}
          </Group>
        ) : (
          <Group key={`${line.text}-${index}`} x={line.x} y={line.y} scaleX={line.scaleX ?? 1}>
            {line.style.backgroundColor
              ? (() => {
                  const padding = getHighlightPadding(line.style.fontSize);

                  return (
                    <Rect
                      x={-padding.x}
                      y={-padding.y / 2}
                      width={line.width + padding.x * 2}
                      height={line.height + padding.y}
                      fill={line.style.backgroundColor}
                      opacity={line.style.opacity}
                      cornerRadius={padding.radius}
                      listening={false}
                    />
                  );
                })()
              : null}
            <Text
              x={0}
              y={getDisplayInkShiftY(line.text, line.style)}
              width={line.width}
              height={line.height}
              text={sanitizeRenderedText(line.text)}
              {...line.style}
              opacity={line.style.opacity}
              textDecoration={line.style.textDecoration}
              wrap="none"
              listening={false}
              perfectDrawEnabled={false}
            />
          </Group>
        ),
      )}
      {showCompositionOverlays && block.overflow ? (
        <Rect
          x={block.x}
          y={block.y}
          width={block.width}
          height={block.height}
          stroke="#b42318"
          strokeWidth={1}
          dash={[3, 3]}
          listening={false}
        />
      ) : null}
    </Group>
    </>
  );

  if (stageName) {
    profiler?.recordOperation(stageName, performanceNow() - startedAt, {
      storyId,
      lines: block.lineBoxes.length,
    });
  }

  return rendered;
};

const renderEditorialLabel = (label: ArticleLayout["kicker"]) =>
  label ? (
    <Group>
      <Rect
        x={label.x}
        y={label.y}
        width={label.width}
        height={label.height}
        fill={label.fill}
        stroke={label.stroke}
        strokeWidth={label.strokeWidth}
        cornerRadius={label.cornerRadius}
       listening={false} perfectDrawEnabled={false} />
      {renderTextBlock(label.textBlock, false)}
    </Group>
  ) : null;

const renderCaption = (
  caption: ArticleLayout["caption"],
  profiler?: PerformanceProfiler,
  storyId?: string,
) =>
  caption ? (
    <Group>
      {(caption.fill || (caption.strokeWidth && caption.strokeWidth > 0)) ? (
        <Rect
          x={caption.x}
          y={caption.y}
          width={caption.width}
          height={caption.height}
          fill={caption.fill ?? "transparent"}
          stroke={caption.stroke}
          strokeWidth={caption.strokeWidth}
          cornerRadius={caption.cornerRadius}
          listening={false}
        />
      ) : null}
      <Group>
        {renderTextBlock(caption.textBlock, false, profiler, "caption-render", storyId)}
        {caption.creditBlock ? renderTextBlock(caption.creditBlock, false, profiler, "caption-render", storyId) : null}
        {caption.sourceBlock ? renderTextBlock(caption.sourceBlock, false, profiler, "caption-render", storyId) : null}
      </Group>
    </Group>
  ) : null;

const getRegionLabel = (order: number) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const letter = alphabet[order % alphabet.length];
  const suffix = order >= alphabet.length ? `${Math.floor(order / alphabet.length) + 1}` : "";

  return `Region ${letter}${suffix}`;
};

const objectLabels: Partial<Record<EditorObjectType, string>> = {
  headline: "Headline",
  subheadline: "Subheadline",
  byline: "Byline",
  location: "Location",
  body: "Body",
  image: "Image",
  caption: "Caption",
  credit: "Image Credit",
  source: "Source",
  kicker: "Kicker",
  strap: "Strap",
  factBox: "Fact Box",
  factBoxHeading: "Fact Box Heading",
  factBoxContent: "Fact Box Content",
  pullQuote: "Pull Quote",
};

const getFrameBadgeText = (articleBox: ArticleBoxModel, layout: ArticleLayout) => {
  const storyId = "id" in articleBox ? String(articleBox.id) : "story";
  const badges = [`Story ${storyId}`, `Layer ${"zIndex" in articleBox ? String(articleBox.zIndex ?? 0) : "0"}`];

  if ("locked" in articleBox && articleBox.locked) {
    badges.push("Locked");
  }

  if ("hidden" in articleBox && articleBox.hidden) {
    badges.push("Hidden");
  }

  if (layout.metrics.overflow) {
    badges.push("Overflow");
  }

  return badges.join("  |  ");
};

const linesEqual = (first: string[], second: string[]) =>
  first.length === second.length && first.every((line, index) => line === second[index]);

const formatDebugLines = (lines: string[]) =>
  lines.map((line, index) => `L${index + 1}: ${line}`).join("\n");

const getCanvasWidth = (text: string, fontFamily: string, fontSize: number, fontStyle = "normal") => {
  if (typeof document === "undefined") {
    return undefined;
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    return undefined;
  }

  context.font = createCanvasFontString(fontFamily, fontSize, fontStyle);

  return context.measureText(text).width;
};

const getTextNodeWidth = (node: Konva.Text) => {
  const textNode = node as Konva.Text & {
    getTextWidth?: () => number;
    measureSize?: (text: string) => { width: number; height: number };
    fontVariant?: () => string;
  };

  if (typeof textNode.getTextWidth === "function") {
    return textNode.getTextWidth();
  }

  if (typeof textNode.measureSize === "function") {
    return textNode.measureSize(node.text()).width;
  }

  return node.width();
};

function ArticleBoxComponent({
  articleBox,
  layout,
  selected,
  selectedObjectType,
  selectedParagraphIndex = 0,
  priorityLabel,
  showPriorityLabel = false,
  showCompositionOverlays = true,
  bodyRendererMode = "line",
  contentMode = false,
  interactionEnabled = true,
  boxDragEnabled = true,
  frameLayoutContext,
  renderProfiler,
  imageSource,
  skyboxTeaser,
  smartLayoutEnabled = false,
  onSelect,
  onSelectObject,
  onSelectParagraph,
  onEditObject,
  onContextMenu,
  onRequestImageReplace,
  onImageCropChange,
  onMove,
  onResize,
  onBeginLiveMove,
  onUpdateLiveMove,
  onEndLiveMove,
  onBeginLiveResize,
  onUpdateLiveResize,
  onEndLiveResize,
}: ArticleBoxProps) {
  const inputLayout=layout;
  const inlinePreview=useInlinePreview("id" in articleBox?String(articleBox.id):"story",inputLayout);
  if(inlinePreview){layout=inlinePreview.mask?maskInlineInk(inlinePreview.layout,inlinePreview.mask):inlinePreview.layout;articleBox=inlinePreview.story;}
  // Preserve the measured neighbouring frames during a manual native edit.
  smartLayoutEnabled = smartLayoutEnabled && !isReferenceLayout(layout);
  const renderStartedAt = performanceNow();
  const storyId = "id" in articleBox ? String(articleBox.id) : "story";
  // Publisher-exclusive: Youth UPDATE's front page suppresses every article
  // box's own frame border (kicker badges keep theirs -- renderEditorialLabel
  // draws that independently). False for every other page/publisher, so
  // nothing else changes.
  const pageType = useEditorStore((state) => state.pageType);
  // Covers both the front page and Youth UPDATE's own inside page (every
  // PageType except "editorial" counts as one or the other) -- editorial
  // pages keep their normal borders, matching every other publisher's.
  const youthUpdateFlatStyle = pageType !== "editorial" && isYouthUpdatePortalSession();
  const resizeSessionRef = useRef<ResizeSession | null>(null);
  const frameInteractionRef = useRef<FrameInteractionState | null>(null);
  const [frameInteraction, setFrameInteraction] = useState<FrameInteractionState | null>(null);
  // Live preview of a picture zoom/slide while the handle is held. Committed
  // to the story on release; held here until the recomposed layout carries
  // the same crop, so the picture never snaps back for a frame in between.
  const imageCropDragRef = useRef<ImageCropDragSession | null>(null);
  const latestImageCropRef = useRef<ImageCropTransform | null>(null);
  const [imageCropPreview, setImageCropPreview] = useState<ImageCropTransform | null>(null);
  // While a handle is held the picture, its dashed outline, the zoom badge and
  // the handles are moved on these Konva nodes directly and the layer is
  // batch-drawn -- no React render per pointer move (a render rebuilds every
  // Konva element of the box: ~30ms per move on a laptop). React sees only the
  // final crop, once, on release.
  const rootGroupRef = useRef<Konva.Group | null>(null);
  useEffect(() => {
    const group = rootGroupRef.current;
    if (!group) {
      return;
    }
    articleBoxGroupRegistry.set(storyId, group);
    return () => {
      if (articleBoxGroupRegistry.get(storyId) === group) {
        articleBoxGroupRegistry.delete(storyId);
      }
    };
  }, [storyId]);
  // If this box re-renders while no interaction owns the cache (a release
  // event that never arrived, a store update mid-drag), drop the bitmap so
  // the fresh React props are what gets drawn.
  useEffect(() => {
    const group = rootGroupRef.current;
    if (group && group.isCached() && interactionCacheOwner === null) {
      group.clearCache();
    }
  });
  const imageCropNodesRef = useRef<{
    picture: Konva.Image | null;
    outline: Konva.Rect | null;
    badge: Konva.Text | null;
    handles: Partial<Record<ResizeHandle, Konva.Rect | null>>;
  }>({ picture: null, outline: null, badge: null, handles: {} });
  const setPictureNode = useCallback((node: Konva.Image | null) => {
    imageCropNodesRef.current.picture = node;
  }, []);
  const skyboxTeaserImageBox = skyboxTeaser
    ? {
        x: Math.max(42, articleBox.width * 0.58),
        y: 18,
        width: Math.max(34, articleBox.width * 0.38),
        height: Math.max(28, articleBox.height - 23),
      }
    : null;
  const activeImageFrame = skyboxTeaserImageBox
    ?? (layout.image
      ? {
          x: layout.image.x,
          y: layout.image.y,
          width: layout.image.width,
          height: layout.image.height,
        }
      : null);
  const committedImageCrop = layout.image?.crop ?? (skyboxTeaser ? articleBox.imageCrop : undefined);
  useEffect(() => {
    if (!imageCropPreview || imageCropDragRef.current) {
      return;
    }
    const settled =
      committedImageCrop &&
      committedImageCrop.zoom === imageCropPreview.zoom &&
      committedImageCrop.x === imageCropPreview.x &&
      committedImageCrop.y === imageCropPreview.y;
    if (settled || !selected) {
      setImageCropPreview(null);
    }
  }, [committedImageCrop, imageCropPreview, selected]);
  const effectiveImageCrop = imageCropPreview ?? committedImageCrop ?? null;
  const bodyWordNodeRefs = useRef(
    new Map<
      string,
      {
        node: Konva.Text;
        segment: NonNullable<ArticleLayoutTextBlock["lineBoxes"][number]["segments"]>[number];
      }
    >(),
  );
  const diagnosticsLoggedKeyRef = useRef("");
  const [hoveredObjectType, setHoveredObjectType] = useState<EditorObjectType | null>(null);
  const selectableObjectBounds = useMemo(() => {
    const bounds = getSelectableObjectBounds(layout);
    if (!skyboxTeaserImageBox) {
      return bounds;
    }
    return [
      ...bounds.filter((entry) => entry.type !== "image"),
      { type: "image" as const, bounds: skyboxTeaserImageBox },
    ];
  }, [
    layout,
    skyboxTeaserImageBox?.x,
    skyboxTeaserImageBox?.y,
    skyboxTeaserImageBox?.width,
    skyboxTeaserImageBox?.height,
  ]);
  const headlineWrappedLines = DEBUG_HEADLINE_PIPELINE ? layout.headline.wrappedLines : [];
  const headlineLineBoxText = DEBUG_HEADLINE_PIPELINE ? layout.headline.lineBoxes.map((line) => line.text) : [];
  const chosenCandidate = DEBUG_HEADLINE_PIPELINE ? layout.metrics.headlineChosenCandidate : [];
  const chosenMatchesWrappedLines =
    DEBUG_HEADLINE_PIPELINE && linesEqual(chosenCandidate, headlineWrappedLines);
  const wrappedMatchesLineBoxes =
    DEBUG_HEADLINE_PIPELINE && linesEqual(headlineWrappedLines, headlineLineBoxText);
  const headlinePipelineMismatch =
    DEBUG_HEADLINE_PIPELINE && (!chosenMatchesWrappedLines || !wrappedMatchesLineBoxes);
  const headlineAuditText = DEBUG_HEADLINE_PIPELINE
    ? `${
        headlinePipelineMismatch ? "HEADLINE PIPELINE MISMATCH\n" : ""
      }Chosen Candidate\n${formatDebugLines(chosenCandidate)}\n\nRendered Line Boxes\n${formatDebugLines(
        headlineLineBoxText,
      )}`
    : "";
  const headlineAuditHeight = DEBUG_HEADLINE_PIPELINE
    ? Math.min(150, Math.max(88, 48 + Math.max(chosenCandidate.length, headlineLineBoxText.length) * 18))
    : 0;
  const headlineAuditY = DEBUG_HEADLINE_PIPELINE
    ? Math.max(4, articleBox.height - headlineAuditHeight - 8)
    : 0;
  const bodyDiagnosticsKey = DEBUG_BODY_TYPOGRAPHY
    ? `${storyId}:${layout.body.columns
        .flatMap((column) => column.lines.flatMap((line) => line.segments?.map((segment) => segment.text) ?? []))
        .join("|")}`
    : "";

  const updateFrameInteraction = (state: FrameInteractionState | null) => {
    frameInteractionRef.current = state;
    setFrameInteraction(state);
  };

  if (DEBUG_BODY_TYPOGRAPHY && selected) {
    bodyWordNodeRefs.current.clear();
  }

  useEffect(() => {
    if (!DEBUG_BODY_TYPOGRAPHY || !selected || diagnosticsLoggedKeyRef.current === bodyDiagnosticsKey) {
      return;
    }

    diagnosticsLoggedKeyRef.current = bodyDiagnosticsKey;

    const logDiagnostics = () => {
      const diagnostics = Array.from(bodyWordNodeRefs.current.values()).map(({ node, segment }) => {
        const renderedFontFamily = node.fontFamily();
        const renderedFontSize = node.fontSize();
        const renderedFontStyle = node.fontStyle() || "normal";
        const renderedFontVariant =
          typeof (node as Konva.Text & { fontVariant?: () => string }).fontVariant === "function"
            ? (node as Konva.Text & { fontVariant: () => string }).fontVariant()
            : "normal";
        const actualCanvasWidth = getCanvasWidth(segment.text, renderedFontFamily, renderedFontSize, renderedFontStyle);
        const transformMatrix = node.getTransform().getMatrix();
        const absoluteTransformMatrix = node.getAbsoluteTransform().getMatrix();

        return {
          word: segment.text,
          measuredFontFamily: segment.measuredFontFamily,
          renderedFontFamily,
          measuredFontSize: segment.measuredFontSize,
          renderedFontSize,
          measuredFontWeight: segment.measuredFontWeight,
          renderedFontWeight: renderedFontStyle,
          measuredFontStyle: segment.measuredFontStyle,
          renderedFontStyle,
          renderedFontVariant,
          measuredFontString: segment.measuredFontString,
          renderedFontString: createCanvasFontString(renderedFontFamily, renderedFontSize, renderedFontStyle),
          measuredWidth: segment.measuredWidth,
          renderedWidth: segment.renderedWidth,
          konvaWidth: node.width(),
          konvaNaturalWidth: getTextNodeWidth(node),
          actualCanvasWidth,
          boundingBoxWidth: node.getClientRect({ skipTransform: true }).width,
          boundingBoxHeight: node.getClientRect({ skipTransform: true }).height,
          scaleX: node.scaleX(),
          scaleY: node.scaleY(),
          letterSpacing: segment.style.letterSpacing ?? 0,
          characterSpacing: segment.style.letterSpacing ?? 0,
          transformMatrix: transformMatrix.join(","),
          absoluteTransformMatrix: absoluteTransformMatrix.join(","),
          sourceFile: "src/components/editor/ArticleBox.tsx + src/engines/ArticleComposer/composeArticleBox.ts",
        };
      });

      if (diagnostics.length > 0) {
        console.table(diagnostics);
        const mismatches = diagnostics.filter((item) => {
          const measuredWidth = Number(item.measuredWidth ?? 0);
          const renderedWidth = Number(item.renderedWidth ?? 0);
          const konvaNaturalWidth = Number(item.konvaNaturalWidth ?? 0);
          const actualCanvasWidth = Number(item.actualCanvasWidth ?? 0);
          const widthMismatch =
            Math.abs(measuredWidth - renderedWidth) > 0.5 ||
            Math.abs(measuredWidth - konvaNaturalWidth) > 0.5 ||
            Math.abs(measuredWidth - actualCanvasWidth) > 0.5;
          const fontMismatch =
            item.measuredFontFamily !== item.renderedFontFamily ||
            item.measuredFontSize !== item.renderedFontSize ||
            item.measuredFontStyle !== item.renderedFontStyle ||
            item.measuredFontString !== item.renderedFontString;

          return widthMismatch || fontMismatch || item.scaleX !== 1 || item.scaleY !== 1 || item.letterSpacing !== 0;
        });

        if (mismatches.length > 0) {
          console.warn("BODY WORD TYPOGRAPHY PIPELINE MISMATCH", {
            responsibleFiles: [
              "src/engines/TypographyEngine/TextMeasure.ts",
              "src/engines/ArticleComposer/composeArticleBox.ts",
              "src/components/editor/ArticleBox.tsx",
            ],
            mismatches,
          });
        }
      }
    };

    const fontsReady = typeof document !== "undefined" ? document.fonts?.ready : undefined;

    if (fontsReady) {
      void fontsReady.then(logDiagnostics);
      return;
    }

    window.setTimeout(logDiagnostics, 0);
  }, [bodyDiagnosticsKey, selected, storyId]);

  const bodyRenderStartedAt = performanceNow();
  const bodyColumnNodes = useMemo(
    () =>
      layout.body.columns.map((column, columnIndex) => (
    <Group key={`body-column-${column.id}`}>
      {showCompositionOverlays && columnIndex > 0 && column.columnIndex > layout.body.columns[columnIndex - 1].columnIndex ? (
        <Line
          points={[
            column.x -
              (column.x -
                layout.body.columns[columnIndex - 1].x -
                layout.body.columns[columnIndex - 1].width) /
                2,
            layout.body.y,
            column.x -
              (column.x -
                layout.body.columns[columnIndex - 1].x -
                layout.body.columns[columnIndex - 1].width) /
                2,
            layout.body.y + layout.body.height,
          ]}
          stroke="#ded7ca"
          strokeWidth={1}
          listening={false}
        />
      ) : null}
      {bodyRendererMode === "segmented"
        ? column.lines.map((line, lineIndex) =>
            line.segments && line.segments.length > 0 && !((line.style?.align ?? line.segments[0]?.style?.align) === "justify" && line.justify) ? (

          <Group key={`body-${columnIndex}-${lineIndex}`}>
            {line.segments.map((segment, segmentIndex) =>
              segment.style.backgroundColor ? (
                (() => {
                  const padding = getHighlightPadding(segment.style.fontSize);

                  return (
                    <Rect
                      key={`body-${columnIndex}-${lineIndex}-${segmentIndex}-background`}
                      x={segment.x - padding.x}
                      y={segment.y - padding.y / 2}
                      width={segment.width + padding.x * 2}
                      height={segment.height + padding.y}
                      fill={segment.style.backgroundColor}
                      opacity={segment.style.opacity}
                      cornerRadius={padding.radius}
                      listening={false}
                    />
                  );
                })()
              ) : null,
            )}
            {line.segments.map((segment, segmentIndex) => (
              <Text
                key={`body-${columnIndex}-${lineIndex}-${segmentIndex}`}
                ref={(node) => {
                  if (DEBUG_BODY_TYPOGRAPHY && selected && node) {
                    bodyWordNodeRefs.current.set(`${columnIndex}:${lineIndex}:${segmentIndex}`, {
                      node,
                      segment,
                    });
                  }
                }}
                x={segment.x}
                y={segment.y}
                height={segment.height}
                text={segment.text}
                {...(segment.constrainWidth === false ? {} : { width: segment.width })}
                {...segment.style}
                opacity={segment.style.opacity}
                textDecoration={segment.style.textDecoration}
                wrap="none"
                listening={false}
                perfectDrawEnabled={false}
              />
            ))}
          </Group>
            ) : null,
          )
        : null}
      <Shape
        x={column.x}
        y={column.y}
        width={column.width}
        height={column.height}
        listening={false}
        perfectDrawEnabled={false}
        sceneFunc={(context) => {
          const nativeContext = (
            context as unknown as {
              _context?: CanvasRenderingContext2D;
            }
          )._context;

          if (!nativeContext) {
            return;
          }

          drawBodyColumn(
            nativeContext,
            bodyRendererMode === "segmented"
              ? {
                  ...column,
                  // Segmented mode draws rich-text lines as Konva Text nodes
                  // above; the canvas pass paints only the lines it did not.
                  lines: column.lines.filter(
                    (line) =>
                      !(line.segments && line.segments.length > 0) ||
                      ((line.style?.align ?? line.segments[0]?.style?.align) === "justify" && line.justify),
                  ),
                }
              : column,
            { x: column.x, y: column.y },
          );
        }}
      />
    </Group>
  )),
    [layout.body, bodyRendererMode, showCompositionOverlays, selected],
  );
  renderProfiler?.recordOperation("body-render", performanceNow() - bodyRenderStartedAt, {
    storyId,
    columns: layout.body.columns.length,
    lines: layout.body.columns.reduce((sum, column) => sum + column.lines.length, 0),
    segments: layout.body.columns.reduce(
      (sum, column) =>
        sum +
        column.lines.reduce((lineSum, line) => lineSum + Math.max(1, line.segments?.length ?? 0), 0),
      0,
    ),
    bodyRendererMode,
    visualTextNodes:
      bodyRendererMode === "line"
        ? layout.body.columns.reduce((sum, column) => sum + column.lines.length, 0)
        : layout.body.columns.reduce(
            (sum, column) =>
              sum + column.lines.reduce((lineSum, line) => lineSum + Math.max(1, line.segments?.length ?? 0), 0),
            0,
          ),
  });

  if (
    DEBUG_HEADLINE_PIPELINE &&
    selected
  ) {
    console.log("ArticleBox headline render audit", {
      wrappedLines: headlineWrappedLines,
      lineBoxes: headlineLineBoxText,
      chosenCandidate,
    });

    if (headlinePipelineMismatch) {
      console.warn("HEADLINE PIPELINE MISMATCH", {
        chosenCandidate,
        wrappedLines: headlineWrappedLines,
        renderedLines: headlineLineBoxText,
      });
    }
  }

  renderProfiler?.recordOperation("article-box-render", performanceNow() - renderStartedAt, {
    storyId,
  });

  const skyboxTeaserImageLeft = skyboxTeaserImageBox?.x ?? layout.image?.x ?? articleBox.width * 0.58;
  const skyboxTeaserTextWidth = Math.max(
    24,
    Math.min(articleBox.width - 12, (skyboxTeaserImageBox?.x ?? skyboxTeaserImageLeft) - 10),
  );
  const skyboxTeaserPageText = skyboxTeaser?.pageNumber
    ? String(skyboxTeaser.pageNumber).padStart(2, "0")
    : "";
  const skyboxTeaserCategoryUnderlineWidth = skyboxTeaser?.category
    ? Math.min(skyboxTeaserTextWidth, Math.max(10, skyboxTeaser.category.length * 4.5))
    : 0;

  const lastBodyTargetIndex = selectableObjectBounds.reduce((last, entry, index) => entry.type === "body" ? index : last, -1);
  const paragraphHitRegions = interactionEnabled && selected && contentMode && selectedObjectType === "body"
        ? (layout.paragraphBounds ?? []).map((paragraph) => {
            const isSelectedParagraph = paragraph.index === selectedParagraphIndex;

            return (
              <Group key={`paragraph-hit-${paragraph.index}`}>
                <Rect
                  x={paragraph.x - 2}
                  y={paragraph.y - 2}
                  width={paragraph.width + 4}
                  height={paragraph.height + 4}
                  stroke={isSelectedParagraph ? "#1f6feb" : "#6aa7ff"}
                  strokeWidth={isSelectedParagraph ? 1.1 : 0.65}
                  dash={isSelectedParagraph ? [] : [3, 4]}
                  fill={isSelectedParagraph ? "rgba(31, 111, 235, 0.045)" : "rgba(255,255,255,0.001)"}
                  onDblClick={(event) => {
                    event.cancelBubble = true;
                    onEditObject("body", paragraph);
                  }}
                  onDblTap={(event) => {
                    event.cancelBubble = true;
                    onEditObject("body", paragraph);
                  }}
                  onClick={(event) => {
                    event.cancelBubble = true;
                    onSelectParagraph?.(paragraph.index, paragraph);
                  }}
                  onTap={(event) => {
                    event.cancelBubble = true;
                    onSelectParagraph?.(paragraph.index, paragraph);
                  }}
                />
                <Text
                  x={paragraph.x + 3}
                  y={Math.max(0, paragraph.y - 14)}
                  width={48}
                  height={12}
                  text={paragraph.label}
                  fill="#1f6feb"
                  fontFamily="Arial"
                  fontSize={8}
                  fontStyle="bold"
                  listening={false}
                  wrap="none"
                />
              </Group>
            );
          })
        : null;

  return (
    <Group
      ref={rootGroupRef}
      x={articleBox.x}
      y={articleBox.y}
      draggable={interactionEnabled && boxDragEnabled}
      onClick={(event) => {
        if (!interactionEnabled) {
          return;
        }

        event.cancelBubble = true;
        onSelect(event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey);
      }}
      onTap={(event) => {
        if (!interactionEnabled) {
          return;
        }

        event.cancelBubble = true;
        onSelect(event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey);
      }}
      onContextMenu={(event) => {
        if (!interactionEnabled) {
          return;
        }

        event.cancelBubble = true;
        event.evt.preventDefault();
        onSelect(false);
        onContextMenu(event.evt.clientX, event.evt.clientY);
      }}
      onDragStart={(event) => {
        if (!interactionEnabled) {
          return;
        }

        if (event.target !== event.currentTarget) {
          return;
        }

        event.cancelBubble = true;
        onSelect(event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey);
        const pointer = getPointerInPageCoordinates(event.target);

        if (smartLayoutEnabled && pointer && onBeginLiveMove) {
          onBeginLiveMove(articleBox, pointer);
          updateFrameInteraction(null);
        }
      }}
      onDragMove={(event) => {
        if (!interactionEnabled) {
          return;
        }

        if (event.target !== event.currentTarget) {
          return;
        }

        if (smartLayoutEnabled && onUpdateLiveMove) {
          const pointer = getPointerInPageCoordinates(event.target);

          if (pointer) {
            onUpdateLiveMove(pointer);
          }
          event.target.position({
            x: articleBox.x,
            y: articleBox.y,
          });
          return;
        }

        if (!frameLayoutContext) {
          return;
        }

        const candidate = {
          ...toFrameLayoutRect(articleBox, storyId),
          x: event.target.x(),
          y: event.target.y(),
        };
        const preview = snapFrameDrag(candidate, frameLayoutContext);

        event.target.position({
          x: preview.rect.x,
          y: preview.rect.y,
        });
        updateFrameInteraction({
          mode: "drag",
          preview,
        });
      }}
      onDragEnd={(event) => {
        if (!interactionEnabled) {
          return;
        }

        if (event.target !== event.currentTarget) {
          return;
        }

        event.cancelBubble = true;
        if (smartLayoutEnabled && onEndLiveMove) {
          onEndLiveMove();
          updateFrameInteraction(null);
          event.target.position({
            x: articleBox.x,
            y: articleBox.y,
          });
          return;
        }

        const finalPreview = frameInteractionRef.current?.mode === "drag"
          ? frameInteractionRef.current.preview
          : null;
        updateFrameInteraction(null);
        onMove({
          x: finalPreview?.rect.x ?? event.target.x(),
          y: finalPreview?.rect.y ?? event.target.y(),
        });
      }}
      onMouseEnter={(event) => {
        if (interactionEnabled) {
          setCursor(event.target.getStage(), "move");
        }
      }}
      onMouseLeave={(event) => setCursor(event.target.getStage(), "default")}
    >
      <Rect
        width={articleBox.width}
        height={articleBox.height}
        fill={
          layout.containerStyles?.article?.containerBackgroundColor &&
          layout.containerStyles.article.containerBackgroundColor !== "transparent"
            ? layout.containerStyles.article.containerBackgroundColor
            : "rgba(255, 254, 249, 0.001)"
        }
        stroke={!youthUpdateFlatStyle && layout.containerStyles?.article?.containerBorderWidth ? (layout.containerStyles.article.containerBorderColor || "#000000") : undefined}
        strokeWidth={youthUpdateFlatStyle ? 0 : layout.containerStyles?.article?.containerBorderWidth || 0}
        cornerRadius={layout.containerStyles?.article?.containerBorderRadius || 0}
        listening={false} perfectDrawEnabled={false} />

      {layout.sandboxBodyBackground ? (()=>{const paint=layout.sandboxBodyBackground;return <Group clipFunc={ctx=>{if(paint.clip)traceShape((ctx as unknown as {_context:CanvasRenderingContext2D})._context,paint.clip,{mode:"rounded",radius:paint.clip.radius});}}><Rect {...paint.bounds} fill={paint.fill} opacity={paint.opacity} cornerRadius={paint.radius} listening={false} perfectDrawEnabled={false}/></Group>;})() : null}
      {!layout.sandboxBodyBackground && "compositionSettings" in articleBox && (articleBox.compositionSettings as {sandbox?:unknown})?.sandbox && layout.body.fill ? (()=>{const top=layout.body.fillOpacity!==undefined?layout.body.y:Math.min(...layout.body.columns.map(column=>column.y),layout.body.y+layout.body.height);return <Rect x={layout.body.x} y={top} width={layout.body.width} height={Math.max(0,layout.body.y+layout.body.height-top)} fill={layout.body.fill} opacity={layout.body.fillOpacity} listening={false} perfectDrawEnabled={false}/>;})() : null}

      {layout.bhopalPage2 ? <BhopalPage2StoryContent box={articleBox} layout={layout} /> : null}
      {layout.swadeshPage3 ? <SwadeshPage3StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.swadeshPage5 ? <SwadeshPage5StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.swadeshPage6 ? <SwadeshPage6StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.swadeshPage1 ? <SwadeshPage1StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.shabdPage2 ? <ShabdPage2StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.shabdPage3 ? <ShabdPage3StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.shabdPage4 ? <ShabdPage4StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.shabdPage5 ? <ShabdPage5StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.shabdPage6 ? <ShabdPage6StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="background" /> : null}
      {layout.shabdPage7 ? <ShabdPage7StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="background" /> : null}
      {layout.shabdPage8 ? <ShabdPage8StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="background" /> : null}
      {layout.shabdPage1 ? <ShabdPage1StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="background" /> : null}
      {layout.swadeshPage8 ? <SwadeshPage8StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.swadeshPage7 ? <SwadeshPage7StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {layout.swadeshPage4 ? <SwadeshPage4StoryContent box={articleBox} layout={layout} phase="background" /> : null}
      {(layout.shabdPage5 || layout.shabdPage4 || layout.shabdPage3 || layout.shabdPage2 || layout.bhopalPage2 || layout.swadeshPage3 || layout.swadeshPage4 || layout.swadeshPage5 || layout.swadeshPage6 || layout.swadeshPage7 || layout.swadeshPage8 || layout.swadeshPage1) && layout.image && imageSource ? <RemoteStoryImage
        source={imageSource} x={layout.image.x} y={layout.image.y}
        width={layout.image.width} height={layout.image.height}
        opacity={layout.image.crop?.opacity ?? 1} crop={effectiveImageCrop} pictureRef={setPictureNode}
      /> : null}
      {layout.swadeshPage3 ? <SwadeshPage3StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.swadeshPage5 ? <SwadeshPage5StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.swadeshPage6 ? <SwadeshPage6StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.swadeshPage1 ? <SwadeshPage1StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.shabdPage2 ? <ShabdPage2StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.shabdPage3 ? <ShabdPage3StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.shabdPage4 ? <ShabdPage4StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.shabdPage5 ? <ShabdPage5StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.shabdPage6 ? <ShabdPage6StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="foreground" /> : null}
      {layout.shabdPage7 ? <ShabdPage7StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="foreground" /> : null}
      {layout.shabdPage8 ? <ShabdPage8StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="foreground" /> : null}
      {layout.shabdPage1 ? <ShabdPage1StoryContent box={articleBox} layout={layout} imageSource={imageSource} phase="foreground" /> : null}
      {layout.swadeshPage8 ? <SwadeshPage8StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.swadeshPage7 ? <SwadeshPage7StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.swadeshPage4 ? <SwadeshPage4StoryContent box={articleBox} layout={layout} phase="foreground" /> : null}
      {layout.referenceImageOverrides?.length ? <ReferenceImageOverrides layout={layout} imageSource={imageSource} /> : null}
      {showCompositionOverlays && showPriorityLabel && priorityLabel ? (
        <Text
          x={4}
          y={4}
          width={Math.max(1, articleBox.width - 8)}
          height={14}
          text={priorityLabel}
          fill="#9f5847"
          fontFamily="Arial"
          fontSize={9}
          fontStyle="bold"
          listening={false}
          wrap="none"
        />
      ) : null}

      {!layout.shabdPage3 && !layout.shabdPage4 && !layout.shabdPage5 && !layout.shabdPage6 && !layout.shabdPage7 && !layout.shabdPage8 && !layout.shabdPage1 && !layout.shabdPage2 && !layout.bhopalPage2 && !layout.swadeshPage3 && !layout.swadeshPage4 && !layout.swadeshPage5 && !layout.swadeshPage6 && !layout.swadeshPage7 && !layout.swadeshPage8 && !layout.swadeshPage1 ? <>
      {renderEditorialLabel(layout.kicker)}
      {renderEditorialLabel(layout.strap)}
      {layout.semanticOutlines?.map((box,index)=><Rect key={`semantic-outline-${index}`} {...box} fill="transparent" stroke={box.stroke} strokeWidth={box.strokeWidth} cornerRadius={box.cornerRadius??0} listening={false}/>)}
      {layout.semanticInsets?.map(inset=><ArticleBox key={inset.id} articleBox={{...articleBox,...inset.frame}} layout={inset.layout} selected={false} selectedObjectType="body" interactionEnabled={false} contentMode showCompositionOverlays={false} onSelect={()=>{}} onSelectObject={()=>{}} onEditObject={()=>{}} onContextMenu={()=>{}} onMove={()=>{}} onResize={()=>{}}/>)}
      {renderTextBlock(layout.headline, showCompositionOverlays, renderProfiler, "headline-render", storyId,roundedHeadlineBackground(articleBox,layout))}
      {layout.subheadlineBackground ? (
        <Rect
          x={layout.subheadlineBackground.x}
          y={layout.subheadlineBackground.y}
          width={layout.subheadlineBackground.width}
          height={layout.subheadlineBackground.height}
          fill={layout.subheadlineBackground.fill}
          stroke={layout.subheadlineBackground.stroke}
          strokeWidth={layout.subheadlineBackground.strokeWidth}
          cornerRadius={4}
          listening={false}
        />
      ) : null}
      {renderTextBlock(layout.subheadline, showCompositionOverlays, renderProfiler, "subheadline-render", storyId)}
      {layout.inlineSubheadline ? layout.inlineSubheadline.map((bulletBlock, idx) => (
        renderTextBlock(bulletBlock, showCompositionOverlays, renderProfiler, "subheadline-render", `${storyId}-inline-bullet-${idx}`)
      )) : null}
      {renderTextBlock(layout.byline, showCompositionOverlays, renderProfiler, "subheadline-render", storyId)}

      {layout.image ? (
        <>
          {imageSource ? (
            <RemoteStoryImage
              source={imageSource}
              shape={layout.image.sandboxShape}
              x={layout.image.x}
              y={layout.image.y}
              width={layout.image.width}
              height={layout.image.height}
              opacity={layout.image.crop?.opacity ?? 1}
              crop={effectiveImageCrop}
              pictureRef={setPictureNode}
            />
          ) : null}
          {layout.image.sandboxShape&&layout.image.sandboxShape.mode!=="rectangle"||layout.image.shapeType && layout.image.shapeType !== "rectangle" ? (
            <Shape
              fill={imageSource ? "rgba(255,255,255,0)" : layout.image.fill}
              stroke={layout.image.stroke}
              strokeWidth={layout.image.strokeWidth}
              opacity={layout.image.crop?.opacity ?? 1}
              listening={false}
              perfectDrawEnabled={false}
              sceneFunc={(context, shape) => {
                renderImageShapePath(context, layout.image!);
                context.fillStrokeShape(shape);
              }}
            />
          ) : (
            <Rect
              x={layout.image.x}
              y={layout.image.y}
              width={layout.image.width}
              height={layout.image.height}
              fill={imageSource ? "rgba(255,255,255,0)" : layout.image.fill}
              stroke={layout.image.stroke}
              strokeWidth={layout.image.strokeWidth}
              opacity={layout.image.crop?.opacity ?? 1}
             listening={false} perfectDrawEnabled={false} />
          )}
          {showCompositionOverlays ? layout.image.lines?.map((line, index) => (
            <Line
              key={`image-line-${index}`}
              points={line.points}
              stroke={line.stroke}
              strokeWidth={line.strokeWidth}
             listening={false} perfectDrawEnabled={false} />
          )) : null}
          {showCompositionOverlays && layout.image.label
            ? renderTextBlock(layout.image.label, showCompositionOverlays, renderProfiler, "image-render", storyId)
            : null}
        </>
      ) : null}

      {skyboxTeaser ? (
        <>
          {skyboxTeaserImageBox ? (
            <>
              {imageSource ? (
                <RemoteStoryImage
                  source={imageSource}
                  x={skyboxTeaserImageBox.x}
                  y={skyboxTeaserImageBox.y}
                  width={skyboxTeaserImageBox.width}
                  height={skyboxTeaserImageBox.height}
                  opacity={1}
                  crop={effectiveImageCrop}
                  pictureRef={setPictureNode}
                />
              ) : null}
              <Rect
                x={skyboxTeaserImageBox.x}
                y={skyboxTeaserImageBox.y}
                width={skyboxTeaserImageBox.width}
                height={skyboxTeaserImageBox.height}
                fill={imageSource ? "rgba(255,255,255,0)" : "#eee8dc"}
                stroke="#d7cfc2"
                strokeWidth={0.5}
                listening={false}
                perfectDrawEnabled={false}
              />
            </>
          ) : null}
          {skyboxTeaser.category ? (
            <>
              <Text
                x={5}
                y={4}
                width={skyboxTeaserTextWidth}
                height={13}
                text={skyboxTeaser.category}
                fill="#b42318"
                fontFamily="Arial, sans-serif"
                fontSize={9.5}
                fontStyle="bold"
                wrap="none"
                ellipsis
                listening={false}
              />
              <Line
                points={[5, 17.5, 5 + skyboxTeaserCategoryUnderlineWidth, 17.5]}
                stroke="#b42318"
                strokeWidth={0.65}
                listening={false}
                perfectDrawEnabled={false}
              />
            </>
          ) : null}
          <Text
            x={5}
            y={20}
            width={skyboxTeaserTextWidth}
            height={Math.max(14, articleBox.height - 24)}
            text={skyboxTeaser.headline}
            fill="#333333"
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize={Math.max(7.5, Math.min(9.5, articleBox.height * 0.16))}
            fontStyle="bold"
            lineHeight={1.18}
            verticalAlign="middle"
            wrap="word"
            ellipsis
            listening={false}
          />
          {skyboxTeaserPageText ? (
            <>
              <Rect
                x={articleBox.width - 24}
                y={4}
                width={19}
                height={13}
                fill="rgba(255, 254, 249, 0.92)"
                stroke="#b42318"
                strokeWidth={0.6}
                listening={false}
                perfectDrawEnabled={false}
              />
              <Text
                x={articleBox.width - 23}
                y={5}
                width={17}
                height={11}
                text={skyboxTeaserPageText}
                fill="#b42318"
                fontFamily="Arial, sans-serif"
                fontSize={7.5}
                fontStyle="bold"
                align="center"
                listening={false}
              />
            </>
          ) : null}
        </>
      ) : null}

      {renderCaption(layout.caption, renderProfiler, storyId)}

      {layout.factBox ? <FactBox layout={layout.factBox} /> : null}

      <Rect
        x={layout.body.x}
        y={layout.body.y}
        width={layout.body.width}
        height={layout.body.height}
        fill={layout.sandboxBodyBackground||layout.body.fillOpacity!==undefined?undefined:layout.body.fill}
       listening={false} perfectDrawEnabled={false} />
      {layout.body.dropCap ? (
        <Text
          x={layout.body.dropCap.x}
          y={layout.body.dropCap.y}
          width={layout.body.dropCap.width}
          height={layout.body.dropCap.height}
          text={layout.body.dropCap.text}
          {...layout.body.dropCap.style}
          wrap="none"
         listening={false} perfectDrawEnabled={false} />
      ) : null}
      {bodyColumnNodes}
      {layout.editorialFloatImage ? (
        <>
          {imageSource ? (
            <RemoteStoryImage
              source={imageSource}
              x={layout.editorialFloatImage.x}
              y={layout.editorialFloatImage.y}
              width={layout.editorialFloatImage.width}
              height={layout.editorialFloatImage.height}
              opacity={layout.editorialFloatImage.opacity ?? 1}
            />
          ) : null}
          <Rect
            x={layout.editorialFloatImage.x}
            y={layout.editorialFloatImage.y}
            width={layout.editorialFloatImage.width}
            height={layout.editorialFloatImage.height}
            fill={imageSource ? "rgba(255,255,255,0)" : layout.editorialFloatImage.fill}
            stroke={layout.editorialFloatImage.stroke}
            strokeWidth={layout.editorialFloatImage.strokeWidth}
            listening={false}
            perfectDrawEnabled={false}
          />
          <Rect
            x={layout.editorialFloatImage.x}
            y={layout.editorialFloatImage.y}
            width={layout.editorialFloatImage.width}
            height={layout.editorialFloatImage.height}
            fill="rgba(255,255,255,0.001)"
            onMouseEnter={(event) => setCursor(event.target.getStage(), "pointer")}
            onMouseLeave={(event) => setCursor(event.target.getStage(), "default")}
            onClick={(event) => {
              const bounds = {
                x: layout.editorialFloatImage!.x,
                y: layout.editorialFloatImage!.y,
                width: layout.editorialFloatImage!.width,
                height: layout.editorialFloatImage!.height,
              };

              event.cancelBubble = true;
              onSelect(event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey);
              onSelectObject("image", bounds);
              onRequestImageReplace?.(event.evt.clientX, event.evt.clientY);
            }}
            onTap={(event) => {
              const touchPoint = event.evt.changedTouches?.[0];
              const bounds = {
                x: layout.editorialFloatImage!.x,
                y: layout.editorialFloatImage!.y,
                width: layout.editorialFloatImage!.width,
                height: layout.editorialFloatImage!.height,
              };

              event.cancelBubble = true;
              onSelect(false);
              onSelectObject("image", bounds);
              onRequestImageReplace?.(touchPoint?.clientX ?? 0, touchPoint?.clientY ?? 0);
            }}
          />
        </>
      ) : null}
      {showCompositionOverlays && layout.body.overflow ? (
        <Rect
          x={layout.body.x}
          y={layout.body.y}
          width={layout.body.width}
          height={layout.body.height}
          stroke="#b42318"
          strokeWidth={1}
          dash={[3, 3]}
          listening={false}
        />
      ) : null}
      {layout.pullQuote ? <PullQuote layout={layout.pullQuote} /> : null}
      {layout.decorativeDividers && layout.decorativeDividers.length > 0
        ? layout.decorativeDividers.map((divider, idx) => (
            <Shape
              key={`decorative-divider-${idx}`}
              listening={false}
              sceneFunc={(context) => {
                const native = (
                  context as unknown as { _context?: CanvasRenderingContext2D }
                )._context;
                if (!native) return;
                native.save();
                native.strokeStyle = divider.color;
                native.lineWidth = divider.strokeWidth;
                if (divider.style !== "solid") {
                  native.setLineDash([divider.dotSize, divider.dotSpacing]);
                }
                native.lineDashOffset = 0;
                native.beginPath();
                native.moveTo(divider.x, divider.y);
                native.lineTo(divider.x + divider.width, divider.y);
                native.stroke();
                native.setLineDash([]);
                native.restore();
              }}
            />
          ))
        : null}
      {showCompositionOverlays ? layout.debugTextRegions.map((region) => (
        <Group key={`debug-region-${region.id}`}>
          <Rect
            x={region.x}
            y={region.y}
            width={region.width}
            height={region.height}
            fill={
              region.status === "usable"
                ? "rgba(31, 122, 140, 0.04)"
                : "rgba(180, 35, 24, 0.05)"
            }
            stroke={region.status === "usable" ? "#1f7a8c" : "#b42318"}
            strokeWidth={0.7}
            dash={[4, 5]}
            listening={false}
          />
          <Text
            x={region.x + 4}
            y={region.y + 4}
            width={Math.max(1, region.width - 8)}
            height={Math.min(88, Math.max(18, region.height - 8))}
            text={`${region.id || getRegionLabel(region.order)}  ${region.status.toUpperCase()}\ncol ${
              region.columnIndex + 1
            }  area ${Math.round(region.area)}\nx ${Math.round(region.x)}  y ${Math.round(
              region.y,
            )}\nw ${Math.round(region.width)}  h ${Math.round(
              region.height,
            )}\ncap ${region.capacity}  lines ${region.assignedLineCount}\nrem ${
              region.remainingCapacity
            }${region.discardReasons.length > 0 ? `\n${region.discardReasons.join(", ")}` : ""}`}
            fill={region.status === "usable" ? "#0d5f75" : "#9f1d17"}
            fontFamily="Arial"
            fontSize={8}
            lineHeight={1.1}
            listening={false}
            wrap="none"
          />
        </Group>
      )) : null}

      </> : null}
      {interactionEnabled ? selectableObjectBounds.map(({ type, bounds }, targetIndex) => {
        const isSelectedObject = selected && contentMode && selectedObjectType === type;
        const isHoveredObject = hoveredObjectType === type;

        return (
          <Group key={`object-hit-${type}-${targetIndex}`}>
            {isSelectedObject || isHoveredObject ? (
              <Rect
                x={bounds.x - 2}
                y={bounds.y - 2}
                width={bounds.width + 4}
                height={bounds.height + 4}
                stroke={isSelectedObject ? "#1f6feb" : "#6aa7ff"}
                strokeWidth={isSelectedObject ? 1 : 0.75}
                dash={isSelectedObject ? [] : [3, 3]}
                fill={isHoveredObject && !isSelectedObject ? "rgba(31, 111, 235, 0.035)" : undefined}
                listening={false}
              />
            ) : null}
            {isHoveredObject ? (
              <Group listening={false}>
                <Rect
                  x={bounds.x}
                  y={Math.max(0, bounds.y - 18)}
                  width={Math.min(112, Math.max(58, (layout.referenceBodyStreams?.find(stream => type === `referenceBody:${stream.key}`)?.label ?? objectLabels[type] ?? type).length * 6 + 16))}
                  height={16}
                  fill="rgba(31, 36, 44, 0.88)"
                  cornerRadius={3}
                 listening={false} perfectDrawEnabled={false} />
                <Text
                  x={bounds.x + 6}
                  y={Math.max(0, bounds.y - 15)}
                  width={104}
                  height={12}
                  text={layout.referenceBodyStreams?.find(stream => type === `referenceBody:${stream.key}`)?.label ?? objectLabels[type] ?? type}
                  fill="#fffdf8"
                  fontFamily="Arial"
                  fontSize={9}
                  fontStyle="bold"
                  wrap="none"
                 listening={false} perfectDrawEnabled={false} />
              </Group>
            ) : null}
            {isSelectedObject ? (
              <Rect
                x={bounds.x}
                y={bounds.y}
                width={bounds.width}
                height={bounds.height}
                stroke="#1f6feb"
                strokeWidth={0.4}
                dash={[2, 4]}
                listening={false}
              />
            ) : null}
            <Rect
              x={bounds.x}
              y={bounds.y}
              width={bounds.width}
              height={bounds.height}
              fill="rgba(255,255,255,0.001)"
              onMouseEnter={(event) => {
                setHoveredObjectType(type);
                setCursor(event.target.getStage(), type === "image" || referenceImageKey(type) ? "pointer" : "text");
              }}
              onMouseLeave={(event) => {
                setHoveredObjectType(null);
                setCursor(event.target.getStage(), "default");
              }}
              onClick={(event) => {
                event.cancelBubble = true;
                onSelect(event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey);
                if ((type === "image" || referenceImageKey(type)) && !event.evt.shiftKey && !event.evt.ctrlKey && !event.evt.metaKey) {
                  onSelectObject(type, bounds);
                  const anchor = getImagePopupAnchor(event.target, { x: event.evt.clientX, y: event.evt.clientY });
                  onRequestImageReplace?.(anchor.x, anchor.y);
                }
              }}
              onTap={(event) => {
                event.cancelBubble = true;
                onSelect(false);
                if (type === "image" || referenceImageKey(type)) {
                  const touchPoint = event.evt.changedTouches?.[0];
                  onSelectObject(type, bounds);
                  const anchor = getImagePopupAnchor(event.target, { x: touchPoint?.clientX ?? 0, y: touchPoint?.clientY ?? 0 });
                  onRequestImageReplace?.(anchor.x, anchor.y);
                }
              }}
              onDblClick={(event) => {
                event.cancelBubble = true;
                onSelectObject(type, bounds);
                onEditObject(type, bounds);
              }}
              onDblTap={(event) => {
                event.cancelBubble = true;
                onSelectObject(type, bounds);
                onEditObject(type, bounds);
              }}
            />
            {targetIndex === lastBodyTargetIndex ? paragraphHitRegions : null}
          </Group>
        );
      }) : null}



      {DEBUG_HEADLINE_PIPELINE && selected ? (
        <Group listening={false}>
          <Rect
            x={6}
            y={headlineAuditY}
            width={Math.max(1, articleBox.width - 12)}
            height={headlineAuditHeight}
            fill="rgba(255, 254, 249, 0.94)"
            stroke={headlinePipelineMismatch ? "#b42318" : "#0d5f75"}
            strokeWidth={1}
           listening={false} perfectDrawEnabled={false} />
          <Text
            x={10}
            y={headlineAuditY + 6}
            width={Math.max(1, articleBox.width - 20)}
            height={headlineAuditHeight - 12}
            text={headlineAuditText}
            fill={headlinePipelineMismatch ? "#9f1d17" : "#0d3f4a"}
            fontFamily={getNewspaperFontStack("sans")}
            fontSize={8}
            lineHeight={1.15}
            wrap="none"
            listening={false}
          />
        </Group>
      ) : null}

      {selected && frameInteraction ? (
        <Group listening={false}>
          {frameInteraction.preview.guides.map((guide) => (
            <Line
              key={guide.id}
              points={
                guide.orientation === "vertical"
                  ? [
                      guide.position - articleBox.x,
                      -articleBox.y,
                      guide.position - articleBox.x,
                      (frameLayoutContext?.pageHeight ?? articleBox.height) - articleBox.y,
                    ]
                  : [
                      -articleBox.x,
                      guide.position - articleBox.y,
                      (frameLayoutContext?.pageWidth ?? articleBox.width) - articleBox.x,
                      guide.position - articleBox.y,
                    ]
              }
              stroke={guide.kind === "baseline" ? "#8f67d3" : "#1687a7"}
              strokeWidth={1}
              dash={guide.kind === "baseline" ? [3, 4] : [8, 5]}
             listening={false} perfectDrawEnabled={false} />
          ))}
          <Rect
            x={frameInteraction.preview.rect.x - articleBox.x}
            y={frameInteraction.preview.rect.y - articleBox.y}
            width={frameInteraction.preview.rect.width}
            height={frameInteraction.preview.rect.height}
            stroke={frameInteraction.preview.outOfBounds ? "#bd2d25" : "#1687a7"}
            strokeWidth={1.4}
            dash={[9, 5]}
            fill={
              frameInteraction.preview.outOfBounds
                ? "rgba(189, 45, 37, 0.06)"
                : "rgba(22, 135, 167, 0.045)"
            }
           listening={false} perfectDrawEnabled={false} />
          {frameInteraction.preview.collisions.map((collision) => (
            <Rect
              key={`${collision.frameId}-${collision.x}-${collision.y}`}
              x={collision.x - articleBox.x}
              y={collision.y - articleBox.y}
              width={collision.width}
              height={collision.height}
              fill="rgba(189, 45, 37, 0.2)"
              stroke="#bd2d25"
              strokeWidth={1}
              dash={[4, 3]}
             listening={false} perfectDrawEnabled={false} />
          ))}
          {frameInteraction.preview.distanceLabels.map((label) => (
            <Group key={label.id}>
              <Rect
                x={label.x - articleBox.x - 22}
                y={label.y - articleBox.y - 8}
                width={44}
                height={16}
                fill="rgba(21, 28, 32, 0.88)"
                cornerRadius={3}
               listening={false} perfectDrawEnabled={false} />
              <Text
                x={label.x - articleBox.x - 20}
                y={label.y - articleBox.y - 5}
                width={40}
                height={10}
                text={label.text}
                fill="#fffdf8"
                fontFamily="Arial"
                fontSize={8}
                align="center"
                wrap="none"
               listening={false} perfectDrawEnabled={false} />
            </Group>
          ))}
        </Group>
      ) : null}

      {interactionEnabled &&
      imageSource &&
      activeImageFrame &&
      selected &&
      contentMode &&
      selectedObjectType === "image" &&
      onImageCropChange ? (() => {
        // Picture-in-frame adjust: the frame (and the text wrapped around it)
        // never moves. The dashed rectangle is the whole bitmap as currently
        // zoomed; its eight handles zoom it, the frame itself slides it.
        const frame: ImageFrameRect = activeImageFrame;
        const drawRect = computeImageDrawRect(frame, effectiveImageCrop);
        const zoomPercent = Math.round((frame.width > 0 ? drawRect.width / frame.width : 1) * 100);
        const beginSession = (handle: ImageCropDragSession["handle"], node: Konva.Node) => {
          const pointer = getPointerInPageCoordinates(node);
          if (!pointer) {
            return;
          }
          imageCropDragRef.current = { handle, startDrawRect: drawRect, startPointer: pointer };
          updateFrameInteraction(null);
          beginInteractionCache(storyId);
        };
        let lastCommittedCrop: ImageCropTransform | null = null;
        const latestOrCurrentCrop = (): ImageCropTransform =>
          lastCommittedCrop ?? normalizeImageCropTransform(frame, effectiveImageCrop);
        const positionHandle = (handle: ResizeHandle, rect: ImageFrameRect) => {
          const local = getHandlePosition(handle, rect);
          return { x: rect.x + local.x - HANDLE_SIZE / 2, y: rect.y + local.y - HANDLE_SIZE / 2 };
        };
        const paintPreview = (crop: ImageCropTransform, node: Konva.Node) => {
          const rect = computeImageDrawRect(frame, crop);
          const nodes = imageCropNodesRef.current;
          nodes.picture?.position({ x: rect.x, y: rect.y });
          nodes.picture?.size({ width: rect.width, height: rect.height });
          nodes.outline?.setAttrs({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
          nodes.badge?.text(`${Math.round(crop.zoom * 100)}%`);
          (Object.keys(nodes.handles) as ResizeHandle[]).forEach((handle) => {
            nodes.handles[handle]?.position(positionHandle(handle, rect));
          });
          node.getLayer()?.batchDraw();
        };
        const previewSession = (node: Konva.Node) => {
          const session = imageCropDragRef.current;
          const pointer = getPointerInPageCoordinates(node);
          if (!session || !pointer) {
            return;
          }
          const delta = { x: pointer.x - session.startPointer.x, y: pointer.y - session.startPointer.y };
          const nextRect =
            session.handle === "pan"
              ? { ...session.startDrawRect, x: session.startDrawRect.x + delta.x, y: session.startDrawRect.y + delta.y }
              : resizeImageDrawRect(session.handle, frame, session.startDrawRect, delta);
          const nextCrop = cropFromImageDrawRect(frame, nextRect);
          latestImageCropRef.current = nextCrop;
          paintPreview(nextCrop, node);
        };
        const endSession = () => {
          const session = imageCropDragRef.current;
          imageCropDragRef.current = null;
          const finalCrop = latestImageCropRef.current;
          latestImageCropRef.current = null;
          endInteractionCache();
          if (session && finalCrop) {
            lastCommittedCrop = finalCrop;
            // Held as React state until the recomposed layout carries the same
            // crop, so the nodes React now re-renders never snap back first.
            setImageCropPreview(finalCrop);
            onImageCropChange(finalCrop);
          }
        };
        const handlePositions = (["nw", "n", "ne", "e", "se", "s", "sw", "w"] as ResizeHandle[]).map((handle) => ({
          handle,
          position: (() => {
            // getHandlePosition is origin-relative (the box handles live at
            // the group origin); the picture's rectangle does not.
            const local = getHandlePosition(handle, drawRect);
            return { x: drawRect.x + local.x, y: drawRect.y + local.y };
          })(),
        }));

        return (
          <>
            <Rect
              x={frame.x}
              y={frame.y}
              width={frame.width}
              height={frame.height}
              fill="rgba(255,255,255,0.001)"
              draggable
              onMouseEnter={(event) => setCursor(event.target.getStage(), zoomPercent > 100 ? "move" : "pointer")}
              onMouseLeave={(event) => setCursor(event.target.getStage(), "default")}
              onClick={(event) => {
                event.cancelBubble = true;
                const anchor = getImagePopupAnchor(event.target, { x: event.evt.clientX, y: event.evt.clientY });
                onRequestImageReplace?.(anchor.x, anchor.y);
              }}
              onTap={(event) => {
                event.cancelBubble = true;
                const touchPoint = event.evt.changedTouches?.[0];
                const anchor = getImagePopupAnchor(event.target, { x: touchPoint?.clientX ?? 0, y: touchPoint?.clientY ?? 0 });
                onRequestImageReplace?.(anchor.x, anchor.y);
              }}
              onDragStart={(event) => {
                event.cancelBubble = true;
                beginSession("pan", event.target);
              }}
              onDragMove={(event) => {
                event.cancelBubble = true;
                previewSession(event.target);
                event.target.position({ x: frame.x, y: frame.y });
              }}
              onDragEnd={(event) => {
                event.cancelBubble = true;
                endSession();
                event.target.position({ x: frame.x, y: frame.y });
              }}
            />
            <Rect
              ref={(node) => {
                imageCropNodesRef.current.outline = node;
              }}
              x={drawRect.x}
              y={drawRect.y}
              width={drawRect.width}
              height={drawRect.height}
              stroke="#1f6feb"
              strokeWidth={1}
              dash={[5, 4]}
              listening={false}
              perfectDrawEnabled={false}
            />
            <Group listening={false}>
              <Rect
                x={frame.x + 4}
                y={frame.y + 4}
                width={44}
                height={16}
                fill="rgba(31, 111, 235, 0.92)"
                cornerRadius={3}
                perfectDrawEnabled={false}
              />
              <Text
                ref={(node) => {
                  imageCropNodesRef.current.badge = node;
                }}
                x={frame.x + 4}
                y={frame.y + 7}
                width={44}
                height={12}
                text={`${zoomPercent}%`}
                fill="#fffdf8"
                fontFamily="Arial"
                fontSize={9}
                fontStyle="bold"
                align="center"
                wrap="none"
                perfectDrawEnabled={false}
              />
            </Group>
            {handlePositions.map(({ handle, position }) => (
              <Rect
                name="image-crop-handle"
                key={`image-crop-${handle}`}
                ref={(node) => {
                  imageCropNodesRef.current.handles[handle] = node;
                }}
                x={position.x - HANDLE_SIZE / 2}
                y={position.y - HANDLE_SIZE / 2}
                width={HANDLE_SIZE}
                height={HANDLE_SIZE}
                fill="#fffef9"
                stroke="#1f6feb"
                strokeWidth={2}
                draggable
                onMouseEnter={(event) => setCursor(event.target.getStage(), handleCursors[handle])}
                onMouseLeave={(event) => setCursor(event.target.getStage(), "default")}
                onDragStart={(event) => {
                  event.cancelBubble = true;
                  beginSession(handle, event.target);
                }}
                onDragMove={(event) => {
                  event.cancelBubble = true;
                  // previewSession re-places every handle (this one included)
                  // on the picture's new rectangle.
                  previewSession(event.target);
                }}
                onDragEnd={(event) => {
                  event.cancelBubble = true;
                  endSession();
                  const finalRect = computeImageDrawRect(frame, latestOrCurrentCrop());
                  event.target.position(positionHandle(handle, finalRect));
                }}
              />
            ))}
          </>
        );
      })() : null}

      {selected ? (
        <>
          <Rect
            name="selection-outline"
            width={articleBox.width}
            height={articleBox.height}
            stroke="#0d5f75"
            strokeWidth={2}
            dash={[7, 4]}
            listening={false}
          />
          <Line
            points={[articleBox.width / 2, 0, articleBox.width / 2, -24]}
            stroke="#0d5f75"
            strokeWidth={1.2}
            listening={false}
          />
          <Rect
            name="rotation-handle"
            x={articleBox.width / 2 - 6}
            y={-36}
            width={12}
            height={12}
            fill="#fffef9"
            stroke="#0d5f75"
            strokeWidth={2}
            cornerRadius={6}
            listening={false}
          />
          <Group listening={false}>
            <Rect
              x={6}
              y={6}
              width={Math.min(articleBox.width - 12, Math.max(150, getFrameBadgeText(articleBox, layout).length * 5.8))}
              height={20}
              fill="rgba(13, 95, 117, 0.92)"
              cornerRadius={3}
             listening={false} perfectDrawEnabled={false} />
            <Text
              x={12}
              y={10}
              width={Math.max(1, articleBox.width - 24)}
              height={12}
              text={getFrameBadgeText(articleBox, layout)}
              fill="#fffdf8"
              fontFamily="Arial"
              fontSize={9}
              fontStyle="bold"
              wrap="none"
             listening={false} perfectDrawEnabled={false} />
          </Group>
          {/* No resize handles when the box is pinned -- they are the resize
              affordance, and drawing them would invite exactly the drag the
              lock exists to prevent. The selection outline and badge stay, so
              the box still reads as selected. */}
          {(boxDragEnabled ? (["nw", "n", "ne", "e", "se", "s", "sw", "w"] as ResizeHandle[]) : []).map((handle) => {
            const handlePosition = getHandlePosition(handle, articleBox);

            return (
              <Rect
                name="resize-handle"
                key={handle}
                x={handlePosition.x - HANDLE_SIZE / 2}
                y={handlePosition.y - HANDLE_SIZE / 2}
                width={HANDLE_SIZE}
                height={HANDLE_SIZE}
                fill="#fffef9"
                stroke="#0d5f75"
                strokeWidth={2}
                draggable
                onDragStart={(event) => {
                  event.cancelBubble = true;
                  const pointer = getPointerInPageCoordinates(event.target);

                  if (!pointer) {
                    return;
                  }

                  if (smartLayoutEnabled && onBeginLiveResize) {
                    resizeSessionRef.current = {
                      handle,
                      startArticleBox: articleBox,
                      startPointer: pointer,
                    };
                    onBeginLiveResize(articleBox, handle, pointer);
                    updateFrameInteraction(null);
                    return;
                  }

                  resizeSessionRef.current = {
                    handle,
                    startArticleBox: articleBox,
                    startPointer: pointer,
                  };
                  updateFrameInteraction(null);
                }}
                onMouseEnter={(event) => setCursor(event.target.getStage(), handleCursors[handle])}
                onMouseLeave={(event) => setCursor(event.target.getStage(), "default")}
                onDragMove={(event) => {
                  event.cancelBubble = true;
                  const session = resizeSessionRef.current;
                  const pointer = getPointerInPageCoordinates(event.target);

                  if (!session || !pointer) {
                    return;
                  }

                  if (smartLayoutEnabled && onUpdateLiveResize) {
                    onUpdateLiveResize(pointer);
                    event.target.position({
                      x: handlePosition.x - HANDLE_SIZE / 2,
                      y: handlePosition.y - HANDLE_SIZE / 2,
                    });
                    return;
                  }

                  const delta = {
                    x: pointer.x - session.startPointer.x,
                    y: pointer.y - session.startPointer.y,
                  };
                  const resized = resizeFromHandle(session.handle, session.startArticleBox, delta);
                  const preview = frameLayoutContext
                    ? snapFrameResize(toFrameLayoutRect(resized, storyId), frameLayoutContext, session.handle)
                    : {
                        rect: toFrameLayoutRect(resized, storyId),
                        guides: [],
                        distanceLabels: [],
                        collisions: [],
                        outOfBounds: false,
                      };

                  updateFrameInteraction({
                    mode: "resize",
                    preview,
                  });
                  event.target.position({
                    x: handlePosition.x - HANDLE_SIZE / 2,
                    y: handlePosition.y - HANDLE_SIZE / 2,
                  });
                }}
                onDragEnd={(event) => {
                  event.cancelBubble = true;
                  const session = resizeSessionRef.current;

                  if (smartLayoutEnabled && onEndLiveResize) {
                    onEndLiveResize();
                    resizeSessionRef.current = null;
                    updateFrameInteraction(null);
                    event.target.position({
                      x: handlePosition.x - HANDLE_SIZE / 2,
                      y: handlePosition.y - HANDLE_SIZE / 2,
                    });
                    return;
                  }

                  const preview = frameInteractionRef.current?.mode === "resize"
                    ? frameInteractionRef.current.preview
                    : null;

                  if (preview) {
                    onResize({
                      ...articleBox,
                      x: preview.rect.x,
                      y: preview.rect.y,
                      width: preview.rect.width,
                      height: preview.rect.height,
                    });
                  }

                  resizeSessionRef.current = null;
                  updateFrameInteraction(null);
                  event.target.position({
                    x: handlePosition.x - HANDLE_SIZE / 2,
                    y: handlePosition.y - HANDLE_SIZE / 2,
                  });
                }}
              />
            );
          })}
        </>
      ) : null}
    </Group>
  );
}

export const ArticleBox = memo(
  ArticleBoxComponent,
  (previous, next) =>
    previous.articleBox.x === next.articleBox.x &&
    previous.articleBox.y === next.articleBox.y &&
    previous.articleBox.width === next.articleBox.width &&
    previous.articleBox.height === next.articleBox.height &&
    previous.layout === next.layout &&
    previous.selected === next.selected &&
    (previous.selected || next.selected
      ? previous.selectedObjectType === next.selectedObjectType &&
        previous.selectedParagraphIndex === next.selectedParagraphIndex &&
        previous.contentMode === next.contentMode &&
        previous.frameLayoutContext === next.frameLayoutContext
      : true) &&
    previous.priorityLabel === next.priorityLabel &&
    previous.showPriorityLabel === next.showPriorityLabel &&
    previous.showCompositionOverlays === next.showCompositionOverlays &&
    previous.bodyRendererMode === next.bodyRendererMode &&
    previous.interactionEnabled === next.interactionEnabled &&
    previous.imageSource === next.imageSource &&
    previous.skyboxTeaser === next.skyboxTeaser &&
    previous.smartLayoutEnabled === next.smartLayoutEnabled &&
    previous.renderProfiler === next.renderProfiler &&
    previous.onSelect === next.onSelect &&
    previous.onSelectObject === next.onSelectObject &&
    previous.onSelectParagraph === next.onSelectParagraph &&
    previous.onEditObject === next.onEditObject &&
    previous.onContextMenu === next.onContextMenu &&
    previous.onRequestImageReplace === next.onRequestImageReplace &&
    previous.onImageCropChange === next.onImageCropChange &&
    previous.onMove === next.onMove &&
    previous.onResize === next.onResize &&
    previous.boxDragEnabled === next.boxDragEnabled,
);
