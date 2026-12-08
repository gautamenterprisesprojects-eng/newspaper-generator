import type { DraftMetadata, DraftSession } from "./DraftDocument";
import { validateDraft } from "./DraftService";
import { createArchivedDraft, validateDraftArchive, type ArchivedDraft } from "./DraftArchive";

const FORMAT = "pagemint-draft";
const FILE_VERSION = 2;
export const DRAFT_FILE_ACCEPT = ".pagemint,application/vnd.pagemint.draft+json";
type FileAsset = { type: string; base64: string };
type DraftFile = Omit<ArchivedDraft, "assets"> & {
  format: typeof FORMAT;
  fileVersion: number;
  assets: Record<string, FileAsset>;
};

function assetBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result.slice(reader.result.indexOf(",") + 1))
      : reject(new Error("Unable to read a local draft asset."));
    reader.onerror = reader.onabort = () => reject(new Error("Unable to read a local draft asset."));
    reader.readAsDataURL(blob);
  });
}

/** One portable file: authoritative structured state plus deduplicated asset bytes. */
export async function encodeDraftFile(draft: ArchivedDraft): Promise<Blob> {
  validateDraft(draft);
  if (draft.archive) await validateDraftArchive(draft);
  const assets = Object.fromEntries(await Promise.all(Object.entries(draft.assets).map(async ([id, blob]) =>
    [id, { type: blob.type, base64: await assetBase64(blob) }] as const)));
  const file: DraftFile = { ...draft, assets, format: FORMAT, fileVersion: draft.archive ? FILE_VERSION : 1 };
  return new Blob([JSON.stringify(file)], { type: "application/vnd.pagemint.draft+json" });
}

/** No upload, database, layout action, or editor mutation occurs while reading. */
export async function readDraftFile(file: Blob): Promise<ArchivedDraft> {
  if (file.size > 768 * 1024 * 1024) throw new Error("This draft exceeds the supported file size.");
  const value = JSON.parse(await file.text()) as DraftFile;
  if (!value || typeof value !== "object" || value.format !== FORMAT || !Number.isInteger(value.fileVersion)) {
    throw new Error("Unable to open this draft.");
  }
  if (value.fileVersion > FILE_VERSION) throw new Error("This draft was created with a newer version of PageMint.");
  if (![1, FILE_VERSION].includes(value.fileVersion)) throw new Error("This draft uses an unsupported PageMint file version.");
  if (value.fileVersion === 1 && value.archive !== undefined) throw new Error("Unable to open this draft.");
  if (!value.assets || typeof value.assets !== "object" || Array.isArray(value.assets)) throw new Error("Unable to open this draft.");
  if (Object.keys(value.assets).length > 4096) throw new Error("Unable to open this draft.");
  const assets = Object.fromEntries(await Promise.all(Object.entries(value.assets).map(async ([id, asset]) => {
    if (!asset || typeof asset.type !== "string" || typeof asset.base64 !== "string" || asset.base64.length > Math.ceil(100 * 1024 * 1024 / 3) * 4) throw new Error("Unable to open this draft.");
    const bytes = Uint8Array.from(atob(asset.base64), character => character.charCodeAt(0));
    const blob = new Blob([bytes], { type: asset.type });
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    if (id !== `${hash}:${blob.type}`) throw new Error("Unable to open this draft.");
    return [id, blob] as const;
  })));
  const draft: ArchivedDraft = { schemaVersion: value.schemaVersion, pageMintVersion: value.pageMintVersion,
    metadata: value.metadata, document: value.document, assets, ...(value.fileVersion === 2 ? { archive: value.archive } : {}) };
  validateDraft(draft);
  if (value.fileVersion === 2) await validateDraftArchive(draft);
  return draft;
}

export async function createDraftFile(session: DraftSession, identity: Pick<DraftMetadata, "id" | "name" | "createdAt">) {
  const metadata: DraftMetadata = { ...identity, updatedAt: new Date().toISOString(), pageCount: session.editor.document.pages.length,
    newspaperName: session.editor.document.metadata.newspaperName, edition: session.editor.document.metadata.edition,
    publicationDate: session.editor.document.metadata.date };
  const blob = await encodeDraftFile(await createArchivedDraft(session, metadata));
  const safeName = metadata.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/g, "").slice(0, 140) || "Newspaper Draft";
  const page = session.editor.document.pages.find(page => page.id === session.editor.activePageId)!;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(metadata.id));
  const suffix = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").slice(0, 16);
  return { blob, metadata, fileName: `${safeName}-page-${page.pageNumber}-${suffix}.pagemint` };
}

export function downloadDraftFile({ blob, fileName }: { blob: Blob; fileName: string }) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = fileName;
  document.body.appendChild(link);
  try { link.click(); } finally {
    link.remove();
    // Give the browser time to start its download before releasing this URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
