import type { RuntimeLayout, RuntimeSlot, SandboxDocument } from "./types";
import type { PrintPDFResult } from "@/engines/PrintPDFEngine/PrintPDFTypes";
import { waitForSandboxFonts } from "./fonts";
import type { StoryBinding } from "./pageState";
import type { SandboxSample } from "./sample";
import { getNmsExportRecipe } from "@/lib/nms/cliffDemo3ManualRecipe";
import { isYouthUpdatePortalSession } from "@/engines/MasterPage/YouthUpdateConfig";

const WORKER_URL = `${process.env.NEXT_PUBLIC_PAGEMINT_SANDBOX_ASSET_PREFIX || ""}/_next/static/sandbox-worker/compose.js`;
type Probe = { font: string; text: string; width: number; ascent: number; descent: number };
type Reply = { id: number; value?: SandboxSample; metrics?: Probe[]; error?: string;
  document?: SandboxDocument; repairs?:string[]; repairIssues?:string[]; draft?: { blob: Blob; fileName: string }; pdf?: PrintPDFResult & { warnings: string[] } };
type Job = { id: number; payload: object; resolve: (value: Reply) => void; reject: (error: unknown) => void;
  signal?: AbortSignal; abort?: () => void; cancelled?: boolean; timer?: ReturnType<typeof setTimeout>; transfers?: Transferable[] };
let worker: Worker | null = null, ready: Promise<void> | null = null, disabled = false, sequence = 0, active: Job | null = null, owners = 0;
const queue: Job[] = [];
const diagnostics = { workers: 0, completed: 0, fallback: "" };
export const sandboxBackgroundDiagnostics = () => ({ ...diagnostics, disabled });
const cancelled = () => new DOMException("Preview replaced by a newer edit.", "AbortError");
function fail(error: unknown) {
  diagnostics.fallback = error instanceof Error ? error.message : String(error);
  disabled = true; worker?.terminate(); worker = null;
  const jobs = [...queue.splice(0), ...(active ? [active] : [])]; active = null;
  for (const job of jobs) { clearTimeout(job.timer); if (job.abort) job.signal?.removeEventListener("abort", job.abort); if (!job.cancelled) job.reject(error); }
}
function pump() {
  if (active || !worker) return;
  const job = queue.shift(); if (!job) return;
  if (job.signal?.aborted) { job.reject(cancelled()); pump(); return; }
  const kind=(job.payload as {kind?:string}).kind;
  const timeout=["pdf","repair","save-draft","read-draft"].includes(kind??"")?180000:30000;
  active = job; job.timer = setTimeout(() => fail(new Error("Background operation timed out.")), timeout);
  try { worker.postMessage({ id: job.id, ...job.payload }, job.transfers ?? []); } catch (error) { fail(error); }
}
function request(payload: object, signal?: AbortSignal, transfers?: Transferable[], priority=false) {
  return new Promise<Reply>((resolve, reject) => {
    if (signal?.aborted) { reject(cancelled()); return; }
    const job: Job = { id: ++sequence, payload, resolve, reject, signal, transfers };
    job.abort = () => { job.cancelled = true; const index = queue.indexOf(job); if (index >= 0) queue.splice(index, 1); reject(cancelled()); };
    signal?.addEventListener("abort", job.abort, { once: true }); priority ? queue.unshift(job) : queue.push(job); pump();
  });
}
export function matchingFonts(probes: Probe[] | undefined) {
  if (!probes?.length) return false;
  const context = document.createElement("canvas").getContext("2d"); if (!context) return false;
  return probes.every(probe => {
    context.font = probe.font; context.textBaseline = "top"; const actual = context.measureText(probe.text);
    return Math.abs(actual.width - probe.width) < .01 && Math.abs(actual.actualBoundingBoxAscent - probe.ascent) < .01 && Math.abs(actual.actualBoundingBoxDescent - probe.descent) < .01;
  });
}
function channel() {
  if (disabled || typeof window === "undefined" || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || getNmsExportRecipe() || isYouthUpdatePortalSession()) throw new Error("Use native foreground preview.");
  if (!worker) {
    try { worker = new Worker(WORKER_URL); diagnostics.workers++; } catch (error) { fail(error); throw error; }
    worker.onerror = event => { event.preventDefault(); fail(new Error("Background preview is unavailable.")); };
    worker.onmessageerror = () => fail(new Error("Background preview message could not be read."));
    worker.onmessage = event => {
      const reply = event.data as Reply, job = active;
      if (!job || reply.id !== job.id) return;
      active = null; clearTimeout(job.timer); if (job.abort) job.signal?.removeEventListener("abort", job.abort);
      if (!job.cancelled) reply.error ? job.reject(Object.assign(new Error(reply.error), { sandboxTask: !reply.error.startsWith("NATIVE_FALLBACK:") })) : job.resolve(reply);
      pump();
    };
  }
}
async function start() {
  channel();
  if (!ready) ready = (async () => {
    await waitForSandboxFonts();
    const probe = await request({ kind: "probe" });
    if (!matchingFonts(probe.metrics)) { fail(new Error("Background font metrics differ from the preview.")); throw new Error("Use native font measurement."); }
  })();
  await ready;
}
export function retainSandboxBackground() {
  owners++;
  return () => {
    if (--owners <= 0) { owners = 0; fail(cancelled()); ready = null; disabled = false; }
  };
}
export async function backgroundSandboxArticle(slot: RuntimeSlot, binding: StoryBinding | undefined, runtime: RuntimeLayout, stories: import("@/lib/newswire").NewswireStory[], language: "hi" | "en", index: number, signal: AbortSignal) {
  await start(); if (signal.aborted) throw cancelled();
  const reply = await request(binding ? { kind: "editorial", slot, binding } :
    { kind: "sample", runtime: { ...runtime, slots: [slot] }, stories: stories.slice(index, index + 1), language, sampleScope: { ids: new Set(runtime.slots.map(s => s.id)), indexOffset: index } }, signal);
  if (!reply.value || !matchingFonts(reply.metrics)) { fail(new Error("Background output requires native font measurement.")); throw new Error("Use native preview."); }
  diagnostics.completed++; return reply.value;
}
export function isSandboxTaskError(error: unknown) {
  return !!error && typeof error === "object" && ((error as {sandboxTask?:boolean}).sandboxTask === true || (error as Error).name === "AbortError");
}
export async function backgroundSandboxRepair(document:SandboxDocument,pageFit=false){
 await start();const reply=await request({kind:"repair",document,pageFit},undefined,undefined,true);
 if(!reply.document)throw Error("Use native layout preparation.");
 return {document:reply.document,actions:reply.repairs??[],issues:reply.repairIssues??[]};
}
export async function backgroundReadSandboxDraft(file: File, publisherId: string) {
  channel(); const bytes = await file.arrayBuffer();
  const reply = await request({ kind: "read-draft", bytes, publisherId }, undefined, [bytes], true);
  if (!reply.document) throw new Error("Background draft could not be opened."); return reply.document;
}
export async function backgroundSaveSandboxDraft(document: SandboxDocument, publisherId: string) {
  channel(); const reply = await request({ kind: "save-draft", document, publisherId }, undefined, undefined, true);
  if (!reply.draft) throw new Error("Background draft could not be saved."); return reply.draft;
}
export async function backgroundSandboxPdf(document: SandboxDocument,preview?:import("./pagePdf").SandboxPreviewSnapshot) {
  const pages = [document, ...(document.editorial?.otherPages.map(p => p.layout) ?? [])];
  if (pages.some(page => page.elements.some(e => !e.hidden && ["artwork", "rule", "panel"].includes(e.kind)))) throw new Error("Use native artwork export.");
  await start(); const reply = await request({ kind: "pdf", document, preview }, undefined, undefined, true);
  if (!reply.pdf || !matchingFonts(reply.metrics)) throw new Error("Use native PDF font measurement."); return reply.pdf;
}
