import type { DraftSession } from "./DraftDocument";
import { FALLBACK_TEASERS } from "@/store/youthUpdateTeaserStore";
import { YOUTH_UPDATE_INSIDE_AUTHOR_SLOT_DEFAULTS } from "@/engines/MasterPage/YouthUpdateConfig";

/** Resolve visible, module-owned fallback content into the detached archive only. */
export function freezeDraftBuiltinDefaults(session: DraftSession): DraftSession {
  if (!/Cliff(?:Front|Inside)YouthUpdate\d+A/.test(JSON.stringify(session))) return session;
  const snapshot = structuredClone(session);
  snapshot.teasers ??= structuredClone(FALLBACK_TEASERS);
  snapshot.insideAuthors ??= structuredClone(YOUTH_UPDATE_INSIDE_AUTHOR_SLOT_DEFAULTS) as unknown as DraftSession["insideAuthors"];
  return snapshot;
}
