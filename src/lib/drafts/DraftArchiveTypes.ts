/** Versioned, documented data only. No renderer or store implementation lives here. */
export type ArchiveFont = {
  family: string; weight: string; style: string; stretch?: string; unicodeRange?: string;
  sourceFamily: string;
  assetId: string; source?: string; embeddingFlags: number; copyright: string; license: string; licenseUrl: string;
};
export type ArchiveResource = { source: string; assetId: string; kind: "image" | "font" | "artwork" | "pdf" };
export type DraftArchive = {
  archiveVersion: 1;
  rendererFingerprint: string;
  publisherId?: string;
  templates: string[];
  fallbackFontFamily?: string;
  resources: ArchiveResource[];
  fonts: ArchiveFont[];
  documentSha256: string;
  manifestSha256: string;
};
export type ArchiveFontSource = Omit<ArchiveFont, "assetId" | "sourceFamily" | "embeddingFlags" | "copyright" | "license" | "licenseUrl"> & { blob: Blob };

export async function archiveHash(value: BufferSource | string): Promise<string> {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
export const archiveAssetId = async (blob: Blob) => `${await archiveHash(await blob.arrayBuffer())}:${blob.type}`;
/** UTF-16 key order, arrays unchanged, JSON number/string encoding. */
export const archiveObjectHash = (value: unknown) => archiveHash(JSON.stringify(value, (_key, entry) =>
  entry && typeof entry === "object" && !Array.isArray(entry)
    ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : entry));
