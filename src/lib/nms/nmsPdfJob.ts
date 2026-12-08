import type { NmsBundlePayload, StoredNmsBundle } from "./nmsBundleTypes";
import { isAllowedNmsPageMintTarget } from "./nmsBundleTypes";
import { buildNmsSequentialEdition, resolveNmsFrontTemplateId } from "./nmsSequentialEdition";
import { postNmsPdfCallback } from "./nmsPdfCallback";
import { markNmsBundleUsed } from "./nmsBundleStorage";
import { cleanupOldNmsArtifacts } from "./nmsRetention";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getNmsBundleDir } from "./nmsBundleStorage";
import { NmsSerialQueue } from "./nmsSerialQueue";

export const generateNmsPdfJob = async (payload: NmsBundlePayload, stored?: StoredNmsBundle) => {
  if (!isAllowedNmsPageMintTarget(payload)) {
    throw new Error("NMS PageMint target is not enabled for headless PDF generation.");
  }

  const nmsArticles = Array.isArray(payload.articles) ? payload.articles : [];
  const frontTemplateId = resolveNmsFrontTemplateId(payload);
  const editionPlan = await buildNmsSequentialEdition(nmsArticles, undefined, frontTemplateId);
  const articles = editionPlan.pages.flatMap((page) => page.articles);
  console.log("[NMS PDF job] sequential edition planned", {
    nmsArticleCount: editionPlan.nmsArticleCount,
    filledArticleCount: editionPlan.filledArticleCount,
    pages: editionPlan.pages.map((page) => ({
      pageNumber: page.pageNumber,
      pageKind: page.pageKind,
      templateId: page.templateId,
      templateName: page.templateName,
      boxCount: page.boxCount,
      nmsArticleCount: page.nmsArticleCount,
      fillArticleCount: page.fillArticleCount,
    })),
  });

  const { generateNmsRealEditorPdf } = await import("./nmsHeadlessPdfRenderer");
  const { pdfPath, filename } = await generateNmsRealEditorPdf({
    ...payload,
    count: articles.length,
    articles,
    editionPlan,
  }, articles);

  let callbackAttempted = false;
  let callbackOk = false;
  try {
    callbackAttempted = true;
    await postNmsPdfCallback(payload, pdfPath);
    callbackOk = true;
  } finally {
    if (stored && callbackOk) {
      await markNmsBundleUsed(stored);
    }
    await cleanupOldNmsArtifacts();
  }

  return {
    pdfPath,
    filename,
    articleCount: articles.length,
    filledArticleCount: editionPlan.filledArticleCount,
    callbackAttempted,
    callbackOk,
  };
};

type QueueReference = Omit<StoredNmsBundle, "summary">;
const queueGlobal = globalThis as typeof globalThis & { __nmsSerialPdfQueue?: NmsSerialQueue<QueueReference> };

export const getNmsPdfQueue = () => {
  if (!queueGlobal.__nmsSerialPdfQueue) {
    queueGlobal.__nmsSerialPdfQueue = new NmsSerialQueue<QueueReference>(
      path.join(getNmsBundleDir(), "pdf-queue"),
      async (reference) => {
        const payload = JSON.parse(await readFile(reference.payloadFile, "utf8")) as NmsBundlePayload;
        const summary = JSON.parse(await readFile(reference.summaryFile, "utf8")) as StoredNmsBundle["summary"];
        console.log("[NMS PDF queue] starting", { job_id: payload.job_id, target_user_id: payload.target_user_id });
        await generateNmsPdfJob(payload, { ...reference, summary });
        console.log("[NMS PDF queue] completed", { job_id: payload.job_id });
      },
    );
  }
  return queueGlobal.__nmsSerialPdfQueue;
};

export const startNmsPdfJob = async (payload: NmsBundlePayload, stored: StoredNmsBundle) => {
  const { summary: _summary, ...reference } = stored;
  const id = `${payload.target_user_id}:${payload.job_id || payload.bundle_id || stored.payloadFile}`;
  const accepted = await getNmsPdfQueue().enqueue(id, reference);
  console.log("[NMS PDF job] queued sequential editor export", {
    accepted,
    job_id: payload.job_id ?? null,
    bundle_id: payload.bundle_id ?? null,
    target_user_id: payload.target_user_id ?? null,
    pagemint_user_id: payload.pagemint_user_id ?? null,
    articleCount: Array.isArray(payload.articles) ? payload.articles.length : 0,
  });
};
