import {newsLinkPrintSlot} from "./newsLink";
import type { ArticleData } from "@/types/editor";
import type { RuntimeSlot } from "./types";
import type { StoryBinding } from "./pageState";
let fits = new WeakMap<StoryBinding, Map<string, ArticleData>>();
const identities = new WeakMap<StoryBinding, { signature: unknown[]; id: number }>();
let sequence = 0;
function bindingRevision(binding: StoryBinding) {
  const signature: unknown[] = [binding.canonicalStoryId, binding.language, binding.variant,binding.imageOverride?.dataUrl,binding.imageOverride?.name,binding.imageOverride?.mimeType,binding.imageCrop?.x,binding.imageCrop?.y,binding.imageCrop?.zoom,binding.imageCrop?.rotation,binding.imageCrop?.opacity];
  for (const object of [binding.source, binding.source.localized?.[binding.language], binding.edits])
    if (object) for (const [key, value] of Object.entries(object)) signature.push(key, value);
  for (const span of binding.headlineFormatting?.spans ?? [])
    for (const [key, value] of Object.entries(span)) signature.push(key, value);
  const previous = identities.get(binding);
  if (previous && signature.length === previous.signature.length && signature.every((v, i) => v === previous.signature[i])) return previous.id;
  const id = ++sequence; identities.set(binding, { signature, id }); return id;
}
export function sandboxCompositionKey(slot: RuntimeSlot, binding: StoryBinding) {
  // Photo bytes can be megabytes. Compare their immutable string values,
  // rather than serialising every full photo for every geometry edit.
  return JSON.stringify(newsLinkPrintSlot(slot)) + ":" + bindingRevision(binding);
}
/** Position changes preserve copyfit capacity. Always run the native final
 * compositor at the actual position; only reuse its fitted source selection.
 * Cut-ins keep the full fitting path because their obstacles use page space. */
export function fittedSandboxCopy(binding: StoryBinding, slot: RuntimeSlot, create: () => ArticleData) {
  if (slot.settings.reservedRegions?.length) return create();
  const { x: _x, y: _y, ...capacity } = newsLinkPrintSlot(slot);
  const key = JSON.stringify(capacity) + ":" + bindingRevision(binding);
  let entries = fits.get(binding);
  if (!entries) { entries = new Map(); fits.set(binding, entries); }
  let data = entries.get(key);
  if (data) { entries.delete(key); entries.set(key, data); return structuredClone(data); }
  data = create(); entries.set(key, structuredClone(data));
  if (entries.size > 6) entries.delete(entries.keys().next().value!);
  return data;
}
export function clearSandboxFitCache() { fits = new WeakMap(); }

const histories = new WeakMap<object, Map<string, import("./sample").SandboxSample>>();
/** Bound recent exact results for undo and page switching; photos are shared
 * through the native sample, never re-encoded or copied for preview caching. */
export function previousSandboxComposition(cache: object, key: string) {
  const entries = histories.get(cache), value = entries?.get(key);
  if (value) { entries!.delete(key); entries!.set(key, value); }
  return value;
}
export function rememberSandboxComposition(cache: object, key: string, value: import("./sample").SandboxSample) {
  let entries = histories.get(cache); if (!entries) { entries = new Map(); histories.set(cache, entries); }
  entries.delete(key); entries.set(key, value);
  if (entries.size > 48) entries.delete(entries.keys().next().value!);
}
