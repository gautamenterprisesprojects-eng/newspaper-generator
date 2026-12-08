import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { getNmsBundleDir, getNmsGeneratedPdfDir } from "./nmsBundleStorage";

const hoursToMs = (hours: number) => Math.max(0, hours) * 60 * 60 * 1000;
const usedBundleRetentionMs = () => hoursToMs(Number(process.env.NMS_USED_BUNDLE_RETENTION_HOURS || 1));
const generatedPdfRetentionMs = () => hoursToMs(Number(process.env.NMS_GENERATED_PDF_RETENTION_HOURS || 28));
/**
 * A bundle's payload only moves into used/ once its PDF job finishes, so a job
 * that fails leaves its payload sitting in the bundle dir forever -- nothing
 * swept it. Left alone that accumulated 1.6GB of dead payloads from failed
 * jobs over about a month. Matches the generated-PDF window: long enough to
 * still have the payload around while debugging a failure, short enough that
 * it cannot pile up indefinitely.
 */
const pendingBundleRetentionMs = () => hoursToMs(Number(process.env.NMS_PENDING_BUNDLE_RETENTION_HOURS || 28));

/** Rewritten every receive, so they are current rather than aged artifacts. */
const ALWAYS_KEEP_BUNDLE_FILES = new Set(["latest.json", "latest.summary.json"]);

const removeOldFiles = async (
  dir: string,
  maxAgeMs: number,
  extensions: Set<string>,
  keepNames: Set<string> = new Set(),
) => {
  const now = Date.now();
  let entries: string[] = [];
  try {
    entries = await readdir(dir);
  } catch {
    return;
  }

  await Promise.all(entries.map(async (entry) => {
    const file = path.join(dir, entry);
    try {
      if (keepNames.has(entry)) return;
      const info = await stat(file);
      if (!info.isFile()) return;
      if (!extensions.has(path.extname(entry).toLowerCase())) return;
      if (now - info.mtimeMs < maxAgeMs) return;
      await rm(file, { force: true });
    } catch {
      // Retention must never break the receive path.
    }
  }));
};

export const cleanupOldNmsArtifacts = async () => {
  await Promise.all([
    removeOldFiles(path.join(getNmsBundleDir(), "used"), usedBundleRetentionMs(), new Set([".json"])),
    removeOldFiles(getNmsGeneratedPdfDir(), generatedPdfRetentionMs(), new Set([".pdf", ".json"])),
    // The bundle dir itself: payloads from jobs that never completed, plus the
    // per-job export-*.json the renderer reads while a job is in flight. The
    // window is far longer than any render (3 minute cap), so nothing in use
    // is ever swept out from under a running job. Subdirectories (used/) are
    // skipped by the isFile check and swept by their own pass above.
    removeOldFiles(getNmsBundleDir(), pendingBundleRetentionMs(), new Set([".json"]), ALWAYS_KEEP_BUNDLE_FILES),
  ]);
};
