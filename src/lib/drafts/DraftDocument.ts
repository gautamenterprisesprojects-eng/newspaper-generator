import type { useEditorStore } from "@/store/editorStore";
import type { WizardDraftSettings } from "@/components/editor/GenerationWizardModal";
import type { usePublisherEditorialAuthorStore } from "@/store/publisherEditorialAuthorStore";
import type { useYouthUpdateTeaserStore } from "@/store/youthUpdateTeaserStore";
import type { useYouthUpdateInsideAuthorStore } from "@/store/youthUpdateInsideAuthorStore";
import type { useYouthUpdateInsideRailStore } from "@/store/youthUpdateInsideRailStore";
import type { useYouthUpdateInsideTeaserLiveStore } from "@/store/youthUpdateInsideTeaserLiveStore";

export const DRAFT_SCHEMA_VERSION = 1;
type EditorState = ReturnType<typeof useEditorStore.getState>;
export type DraftEditorState = Pick<EditorState,
  "document" | "stories" | "activePageId" | "pageType" | "canvasMode" | "smartLayout" |
  "selectedStoryId" | "selectedFrameId" | "selectedFrameIds" | "selectedObjectType" | "zoom"
>;
export type DraftSession = {
  editor: DraftEditorState;
  wizard: WizardDraftSettings;
  publisher: Pick<ReturnType<typeof usePublisherEditorialAuthorStore.getState>, "defaults" | "authors" | "selectedAuthors">;
  teasers: ReturnType<typeof useYouthUpdateTeaserStore.getState>["teasers"];
  insideAuthors: ReturnType<typeof useYouthUpdateInsideAuthorStore.getState>["authors"];
  insideRail: ReturnType<typeof useYouthUpdateInsideRailStore.getState>["items"];
  insideTeasers: ReturnType<typeof useYouthUpdateInsideTeaserLiveStore.getState>["items"];
  frontTeaser: { headline: string; imageUrl: string } | null;
};
export type DraftMetadata = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  pageCount: number;
  newspaperName: string;
  edition: string;
  publicationDate: string;
};
export type PageMintDraftDocument = {
  schemaVersion: number;
  pageMintVersion: string;
  metadata: DraftMetadata;
  document: DraftSession;
  /** Local URLs in document are replaced by pagemint-asset:<sha256> references. */
  assets: Record<string, Blob>;
};
