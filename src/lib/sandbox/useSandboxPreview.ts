"use client";
import { useEffect, useMemo, useState } from "react";
import { composeCachedBoundArticle } from "./pageComposition";
import { composeSandboxSample, type SandboxSample, type SandboxSampleCache } from "./sample";
import { sandboxCompositionKey, previousSandboxComposition, rememberSandboxComposition } from "./compositionCache";
import { yieldSandboxTask } from "./previewScheduling";
import { backgroundSandboxArticle } from "./backgroundComposition";
import type { RuntimeLayout, SandboxDocument } from "./types";
import type { NewswireStory } from "@/lib/newswire";

type Plan = { document: SandboxDocument; runtime: RuntimeLayout | null; ready: boolean; editorial: boolean;
  language: "hi" | "en"; stories: NewswireStory[]; error: string; cache: SandboxSampleCache };
type Result = { plan: Plan; articles: SandboxSample[]; error: string; pending: boolean };
export function useSandboxPreview(plan: Plan) {
  const [completed, setCompleted] = useState<Result | null>(null);
  const cached = useMemo(() => {
    if (!plan.ready || !plan.runtime || plan.error) return [];
    const result: SandboxSample[] = [];
    for (const [index, slot] of plan.runtime.slots.entries()) {
      const binding = plan.document.editorial?.assignments[slot.id];
      if (plan.editorial && !binding) continue;
      const key = plan.editorial ? sandboxCompositionKey(slot, binding!) : JSON.stringify([slot, plan.stories[index] ?? null, plan.language]);
      const old = plan.cache.get(slot.id);
      const value = old?.key === key ? old.value : previousSandboxComposition(plan.cache, key);
      if (value) result.push(value);
      else if(old?.value) result.push(old.value); // Keep the last preview visible while this article recomposes.
    }
    return result;
  }, [plan]);
  useEffect(() => {
    if (!plan.ready || !plan.runtime || plan.error) return;
    const controller = new AbortController(), runtime = plan.runtime, ids = new Set(runtime.slots.map(s => s.id));
    for (const id of plan.cache.keys()) if (!ids.has(id)) plan.cache.delete(id);
    const articles: SandboxSample[] = [], failures = new Map<string, string>();
    void (async () => {
      for (const [index, slot] of runtime.slots.entries()) {
        if (controller.signal.aborted) return;
        const binding = plan.document.editorial?.assignments[slot.id];
        if (plan.editorial && !binding) continue;
        const key = plan.editorial ? sandboxCompositionKey(slot, binding!) : JSON.stringify([slot, plan.stories[index] ?? null, plan.language]);
        const old = plan.cache.get(slot.id), hit = old?.key === key ? old.value : previousSandboxComposition(plan.cache, key);
        if (hit) { articles.push(hit); continue; }
        try {
          let value: SandboxSample | undefined;
          try { value = await backgroundSandboxArticle(slot, plan.editorial ? binding : undefined, runtime, plan.stories, plan.language, index, controller.signal); }
          catch (error) {
            if (controller.signal.aborted) return;
            await yieldSandboxTask(controller.signal);
            value = plan.editorial ? composeCachedBoundArticle(slot, binding!, plan.cache) :
              composeSandboxSample({ ...runtime, slots: [slot] }, plan.stories.slice(index, index + 1), plan.language, plan.cache, failures, { ids, indexOffset: index })[0];
          }
          if (value) { plan.cache.set(slot.id, { key, value }); rememberSandboxComposition(plan.cache, key, value); }
          if (value) articles.push(value);
        } catch (error) { failures.set(slot.id, (error as Error).message); }
        if (controller.signal.aborted) return;
        const composedIds = new Set(articles.map(a => a.story.id));
        setCompleted({ plan, articles: [...articles, ...cached.filter(a => !composedIds.has(a.story.id))], error: [plan.error, ...failures.values()].filter(Boolean).join("; "), pending: true });
      }
      if (!controller.signal.aborted) setCompleted({ plan, articles, error: [plan.error, ...failures.values()].filter(Boolean).join("; "), pending: false });
    })().catch(error => { if (!controller.signal.aborted) setCompleted({ plan, articles, error: (error as Error).message, pending: false }); });
    return () => controller.abort();
  }, [plan]);
  if (!plan.ready || !plan.runtime || plan.error) return { articles: [], error: plan.error, pending: false };
  return completed?.plan === plan ? completed : { articles: cached, error: plan.error, pending: true };
}
