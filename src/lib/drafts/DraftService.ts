import { DRAFT_SCHEMA_VERSION, type DraftMetadata, type DraftSession, type PageMintDraftDocument } from "./DraftDocument";
import { version } from "../../../package.json";

const ASSET_PREFIX = "pagemint-asset:";
const DB_NAME = "PageMintDrafts";
const invalid = () => new Error("Unable to open this draft.");
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const requireValue: (condition: unknown) => asserts condition = condition => { if (!condition) throw invalid(); };
const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const richText = (value: unknown) => typeof value === "string" || (object(value) && Array.isArray(value.spans) && value.spans.every(span => object(span) && typeof span.text === "string"));

/** Reject runtime objects and cycles; never serialize the Zustand store itself. */
function assertData(value: unknown, parents = new Set<object>()): void {
  if (value === null || value === undefined || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  requireValue(typeof value === "object" && value !== null && !parents.has(value));
  requireValue(Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype);
  parents.add(value);
  for (const entry of Object.values(value)) assertData(entry, parents);
  parents.delete(value);
}

/** Structural and reference checks run before any editor state is replaced. */
export function validateSession(value: unknown): asserts value is DraftSession {
  assertData(value);
  requireValue(object(value) && object(value.editor));
  const editor = value.editor;
  const doc = editor.document;
  requireValue(object(doc) && typeof doc.id === "string" && object(doc.metadata));
  for (const key of ["newspaperName", "edition", "date", "language", "version"]) requireValue(typeof doc.metadata[key] === "string");
  requireValue(Array.isArray(doc.pages) && doc.pages.length > 0 && Array.isArray(doc.masterPages));
  for (const key of ["stories", "frames", "assets", "advertisements", "masters", "layers", "pageTemplates", "styles", "headerSystem", "settings"]) requireValue(object(doc[key]));
  const frames = doc.frames as Record<string, unknown>;
  const stories = doc.stories as Record<string, unknown>;
  for (const [id, story] of Object.entries(stories)) {
    requireValue(object(story) && story.id === id);
    for (const key of ["headline", "subheadline", "body"]) requireValue(richText(story[key]));
    for (const key of ["caption", "richText", "imageSettings", "typography", "editorialStyling", "byline"]) requireValue(object(story[key]));
  }
  const pageIds = new Set<string>();
  for (const page of doc.pages) {
    requireValue(object(page) && typeof page.id === "string" && !pageIds.has(page.id));
    pageIds.add(page.id);
    requireValue(finite(page.pageNumber) && typeof page.pageType === "string" && object(page.masterPage) && object(page.grid));
    for (const key of ["width", "height", "contentX", "contentY", "contentWidth", "contentHeight"]) requireValue(finite(page.masterPage[key]));
    for (const key of ["frameIds", "stories", "advertisements", "photos", "notes", "guides"]) requireValue(Array.isArray(page[key]));
    for (const id of page.frameIds as unknown[]) {
      requireValue(typeof id === "string");
      const frame = frames[id];
      // Existing imports can share a frame reference between pages. Preserve that
      // document exactly rather than enforcing a stricter ownership model here.
      requireValue(object(frame) && frame.id === id && typeof frame.pageId === "string" && object(frame.bounds));
      for (const key of ["geometry", "style", "containerStyle", "frameStyle", "metadata", "baselineSettings", "snapSettings"]) requireValue(object(frame[key]));
      for (const key of ["x", "y", "width", "height"]) requireValue(finite(frame.bounds[key]));
      requireValue(!frame.storyId || (typeof frame.storyId === "string" && object(stories[frame.storyId])));
    }
  }
  for (const frame of Object.values(frames)) requireValue(object(frame) && typeof frame.pageId === "string" && pageIds.has(frame.pageId));
  requireValue(typeof editor.activePageId === "string" && pageIds.has(editor.activePageId));
  requireValue(["single", "facing", "continuous-vertical", "continuous-horizontal", "presentation"].includes(String(editor.canvasMode)));
  requireValue(typeof editor.pageType === "string" && object(editor.smartLayout) && typeof editor.smartLayout.enabled === "boolean" && finite(editor.zoom));
  requireValue(Array.isArray(editor.stories) && Array.isArray(editor.selectedFrameIds));
  for (const story of editor.stories) {
    requireValue(object(story) && typeof story.id === "string" && object(story.articleData) && object(story.compositionSettings));
    for (const key of ["x", "y", "width", "height", "headlineFontSize", "bodyFontSize", "subheadlineFontSize"]) requireValue(finite(story[key]));
    for (const key of ["headline", "subheadline", "body"]) {
      const text = story.articleData[key];
      requireValue(richText(text));
    }
  }
  requireValue(object(value.wizard) && typeof value.wizard.tab === "string" && typeof value.wizard.layoutDesign === "string" && finite(value.wizard.articleCount));
  for (const key of ["layoutDesignCategory", "category", "secondaryCategory", "languageMode", "bylineName"]) requireValue(typeof value.wizard[key] === "string");
  requireValue(object(value.wizard.subheadingStyle) && finite(value.wizard.subheadingOpacity));
  for (const key of ["colouredHeadings", "tintedStoryBackground", "inlineColumnSubheadings", "professionalJustification", "urduMode"]) requireValue(typeof value.wizard[key] === "boolean");
  requireValue(object(value.wizard.manualBoxEntries) && Array.isArray(value.wizard.pageAdvertisements));
  requireValue(object(value.publisher) && Array.isArray(value.publisher.authors) && Array.isArray(value.publisher.selectedAuthors));
  requireValue(value.teasers === null || (Array.isArray(value.teasers) && value.teasers.length === 4));
  requireValue(value.insideAuthors === null || (Array.isArray(value.insideAuthors) && value.insideAuthors.length === 3));
  requireValue(Array.isArray(value.insideRail) && Array.isArray(value.insideTeasers));
  requireValue(value.frontTeaser === null || (object(value.frontTeaser) && typeof value.frontTeaser.headline === "string" && typeof value.frontTeaser.imageUrl === "string"));
  const headers = doc.headerSystem as Record<string, unknown>;
  requireValue(object(headers.headerSets) && object(headers.publicationProfiles) && object(headers.sectionHeaderSetOverrides));
  for (const set of Object.values(headers.headerSets)) {
    requireValue(object(set) && object(set.front) && object(set.inside) && object(set.sectionOverrides) && object(set.perPageOverrides));
    requireValue(typeof set.publicationProfileId === "string" && object(headers.publicationProfiles[set.publicationProfileId]));
    for (const [header, slots] of [[set.front, ["masthead", "eyebrowLeft", "eyebrowCenter", "eyebrowRight", "footerLine", "skyline", "leftEar", "rightEar"]], [set.inside, ["left", "center", "right"]]] as const) {
      requireValue(finite(header.height) && object(header.componentVisibility));
      for (const slot of slots) requireValue(object(header[slot]) && typeof header[slot].template === "string");
    }
  }
  for (const key of ["activeHeaderSetId", "defaultHeaderSetId"]) requireValue(headers[key] === null || (typeof headers[key] === "string" && object(headers.headerSets[headers[key] as string])));
}

export function validateDraft(value: unknown): asserts value is PageMintDraftDocument {
  requireValue(object(value) && Number.isInteger(value.schemaVersion));
  if (Number(value.schemaVersion) > DRAFT_SCHEMA_VERSION) throw new Error("This draft was created with a newer version of PageMint.");
  // Version 1 is the first draft format; no historical migrations exist yet.
  if (value.schemaVersion !== DRAFT_SCHEMA_VERSION) throw new Error("This draft uses an unsupported PageMint draft version.");
  const meta = value.metadata;
  requireValue(object(meta) && typeof meta.id === "string" && typeof meta.name === "string" && meta.name.trim());
  requireValue(typeof meta.createdAt === "string" && Number.isFinite(Date.parse(meta.createdAt)) && typeof meta.updatedAt === "string" && Number.isFinite(Date.parse(meta.updatedAt)));
  validateSession(value.document);
  requireValue(meta.pageCount === value.document.editor.document.pages.length && object(value.assets));
  for (const blob of Object.values(value.assets)) requireValue(blob instanceof Blob);
}

async function mapStrings(value: unknown, map: (text: string) => Promise<string>): Promise<unknown> {
  if (typeof value === "string") return map(value);
  if (Array.isArray(value)) return Promise.all(value.map(entry => mapStrings(entry, map)));
  if (object(value)) return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, entry]) => [key, await mapStrings(entry, map)])));
  return value;
}

export async function serializePageMintDocument(session: DraftSession, metadata: DraftMetadata, resolveLocalAsset?: (source: string) => Promise<Blob>, formatLocalReference?: (source: string, reference: string) => string): Promise<PageMintDraftDocument> {
  validateSession(session);
  const assets: Record<string, Blob> = {};
  const urls = new Map<string, Promise<string>>();
  const document = await mapStrings(session, text => {
    if (!text.startsWith("blob:") && !/^data:(image\/|font\/|application\/(pdf|octet-stream))/i.test(text)) return Promise.resolve(text);
    let saved = urls.get(text);
    if (!saved) {
      saved = (async () => {
        const blob = resolveLocalAsset ? await resolveLocalAsset(text) : await (async () => {
          const response = await fetch(text);
          if (!response.ok) throw new Error("Unable to save a local draft asset.");
          return response.blob();
        })();
        const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
        const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("") + ":" + blob.type;
        assets[id] ??= blob;
        // SVG header consumers identify editable SVGs by their URL prefix.
        const reference = ASSET_PREFIX + (blob.type.startsWith("image/svg+xml") ? "svg:" : "") + id;
        return formatLocalReference ? formatLocalReference(text, reference) : reference;
      })();
      urls.set(text, saved);
    }
    return saved;
  }) as DraftSession;
  return { schemaVersion: DRAFT_SCHEMA_VERSION, pageMintVersion: version, metadata, document, assets };
}

export async function deserializePageMintDocument(value: unknown): Promise<{ session: DraftSession; release: () => void }> {
  validateDraft(value);
  const sources = new Map<string, Promise<string>>();
  const release = () => { sources.clear(); };
  try {
    const session = await mapStrings(value.document, async text => {
      if (text.startsWith("blob:")) throw invalid(); // Expired URLs are never an acceptable draft asset.
      if (!text.startsWith(ASSET_PREFIX)) return text;
      const reference = text.slice(ASSET_PREFIX.length);
      const svg = reference.startsWith("svg:");
      const id = svg ? reference.slice(4) : reference;
      requireValue(value.assets[id] instanceof Blob);
      // Existing uploads use data URLs. Production permits data: assets but
      // blocks blob: URLs, so restore through the same supported representation.
      if (!sources.has(id)) sources.set(id, svg
        ? value.assets[id].text().then(text => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`)
        : new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(invalid());
          reader.onerror = () => reject(invalid());
          reader.onabort = () => reject(invalid());
          reader.readAsDataURL(value.assets[id]);
        }));
      return sources.get(id)!;
    }) as DraftSession;
    validateSession(session);
    return { session, release };
  } catch (error) { release(); throw error; }
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("drafts", { keyPath: "metadata.id" });
      request.result.createObjectStore("summaries", { keyPath: "id" });
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Draft storage is busy. Close other PageMint tabs and try again."));
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
  });
}

async function readStore(store: string, id?: string): Promise<unknown> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(store, "readonly");
      const request = id === undefined ? transaction.objectStore(store).getAll() : transaction.objectStore(store).get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export async function saveDraft(session: DraftSession, identity: Pick<DraftMetadata, "id" | "name" | "createdAt">): Promise<DraftMetadata> {
  const metadata: DraftMetadata = { ...identity, updatedAt: new Date().toISOString(), pageCount: session.editor.document.pages.length,
    newspaperName: session.editor.document.metadata.newspaperName, edition: session.editor.document.metadata.edition, publicationDate: session.editor.document.metadata.date };
  const draft = await serializePageMintDocument(session, metadata);
  validateDraft(draft);
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(["drafts", "summaries"], "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error("Draft save was interrupted."));
      transaction.objectStore("drafts").put(draft);
      transaction.objectStore("summaries").put(metadata);
    });
  } finally { db.close(); }
  return metadata;
}

export const getDraft = (id: string) => readStore("drafts", id);
export async function listDrafts(): Promise<DraftMetadata[]> {
  const records = await readStore("summaries") as DraftMetadata[];
  return records.filter(record => object(record) && typeof record.id === "string" && typeof record.name === "string" &&
    typeof record.updatedAt === "string" && Number.isFinite(Date.parse(record.updatedAt)) && typeof record.createdAt === "string" &&
    Number.isFinite(Date.parse(record.createdAt)) && finite(record.pageCount) && typeof record.edition === "string")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
