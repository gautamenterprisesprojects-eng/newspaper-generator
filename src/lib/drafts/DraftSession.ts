"use client";
import {flushInlineCopy} from "@/lib/editor/flushInline";

import { create } from "zustand";
import { unstable_batchedUpdates } from "react-dom";
import { resetEditorDraftRuntime, useEditorStore } from "@/store/editorStore";
import { usePublisherEditorialAuthorStore } from "@/store/publisherEditorialAuthorStore";
import { useYouthUpdateTeaserStore } from "@/store/youthUpdateTeaserStore";
import { useYouthUpdateInsideAuthorStore } from "@/store/youthUpdateInsideAuthorStore";
import { useYouthUpdateInsideRailStore } from "@/store/youthUpdateInsideRailStore";
import { useYouthUpdateInsideTeaserLiveStore } from "@/store/youthUpdateInsideTeaserLiveStore";
import type { WizardDraftSettings } from "@/components/editor/GenerationWizardModal";
import type { DraftMetadata, DraftSession } from "./DraftDocument";
import { deserializePageMintDocument, getDraft, validateDraft } from "./DraftService";
import { createDraftFile, downloadDraftFile, readDraftFile } from "./DraftFile";
import { prepareDraftArchive, type ArchivedDraft } from "./DraftArchive";
import { activateDraftResources, activeDraftFontSources } from "./DraftArchiveRuntime";
import { ensureDraftFontSources } from "./DraftArchiveFonts";
import { clearTextMeasurementCache } from "@/engines/TypographyEngine/TextMeasure";
import { clearHeaderSvgTemplateCache } from "@/engines/HeaderSystem/HeaderSvgTemplate";
import { advanceDraftRestoreEpoch } from "./DraftLifecycle";

type Participant<T> = { read: () => T; restore: (value: T) => void };
let wizard: Participant<WizardDraftSettings> | null = null;
let teaser: Participant<DraftSession["frontTeaser"]> | null = null;
let lastWizard: WizardDraftSettings | null = null;
let lastTeaser: DraftSession["frontTeaser"] = null;
let restoring = false;
let releaseAssets: (() => void) | undefined;
let restoredStories: DraftSession["editor"]["stories"] | undefined;
let restoredDocument: DraftSession["editor"]["document"] | undefined;
let restoredStoryIds = new Set<string>();
const pageDrafts = new Map<string, DraftMetadata>();
const draftScope = (editor: DraftSession["editor"]) => JSON.stringify([editor.document.id, editor.activePageId]);

export const useDraftSession = create<{
  current: DraftMetadata | null; scope: string | null; dirty: boolean; revision: number; restoreRevision: number;
}>(() => ({ current: null, scope: null, dirty: false, revision: 0, restoreRevision: 0 }));

export function markDraftChanged() {
  if (!restoring) useDraftSession.setState(state => ({ dirty: true, revision: state.revision + 1 }));
}

export function registerDraftWizard(participant: Participant<WizardDraftSettings>) {
  wizard = participant;
  lastWizard = participant.read();
  return () => { if (wizard === participant) wizard = null; };
}
export function notifyDraftWizard(value: WizardDraftSettings) {
  if (lastWizard && Object.keys(value).some(key => value[key as keyof WizardDraftSettings] !== lastWizard![key as keyof WizardDraftSettings])) markDraftChanged();
  lastWizard = value;
}
export function registerDraftTeaser(participant: Participant<DraftSession["frontTeaser"]>) {
  teaser = participant;
  lastTeaser = participant.read();
  return () => { if (teaser === participant) teaser = null; };
}
export function notifyDraftTeaser(value: DraftSession["frontTeaser"]) {
  if (lastTeaser?.headline !== value?.headline || lastTeaser?.imageUrl !== value?.imageUrl) markDraftChanged();
  lastTeaser = value;
}

/** Only the initial restored render bypasses existing reactive geometry adjustments. */
export const isDraftRestoredRender = (stories: DraftSession["editor"]["stories"], document: DraftSession["editor"]["document"]) => stories === restoredStories && document === restoredDocument;
/** Existing generated teaser content must not be replaced by a new newswire request. */
export const hasDraftTeaserForStories = (stories: DraftSession["editor"]["stories"]) => stories.length > 0 && stories.every(story => restoredStoryIds.has(story.id));

export function observeDraftChanges() {
  const unsubs = [useEditorStore.subscribe((state, before) => {
    if (!restoring && draftScope(state) !== draftScope(before)) {
      const scope = draftScope(state);
      useDraftSession.setState({ scope, current: pageDrafts.get(scope) ?? null });
      markDraftChanged();
      return;
    }
    if (state.document !== before.document || state.stories !== before.stories || state.smartLayout !== before.smartLayout || state.pageType !== before.pageType) markDraftChanged();
  })];
  // Publisher hydration flags and store actions are deliberately excluded.
  unsubs.push(usePublisherEditorialAuthorStore.subscribe((state, before) => {
    if (state.defaults !== before.defaults || state.authors !== before.authors || state.selectedAuthors !== before.selectedAuthors) markDraftChanged();
  }));
  unsubs.push(useYouthUpdateTeaserStore.subscribe((state, before) => { if (state.teasers !== before.teasers) markDraftChanged(); }));
  unsubs.push(useYouthUpdateInsideAuthorStore.subscribe((state, before) => { if (state.authors !== before.authors) markDraftChanged(); }));
  unsubs.push(useYouthUpdateInsideRailStore.subscribe((state, before) => { if (state.items !== before.items) markDraftChanged(); }));
  unsubs.push(useYouthUpdateInsideTeaserLiveStore.subscribe((state, before) => { if (state.items !== before.items) markDraftChanged(); }));
  return () => unsubs.forEach(unsubscribe => unsubscribe());
}

/** Explicitly select authoritative state, then detach it before asynchronous asset IO. */
export function captureDraftSession(): DraftSession {
  if (!wizard || !teaser) throw new Error("The editor is still preparing draft support. Please try again.");
  const state = useEditorStore.getState();
  const publisher = usePublisherEditorialAuthorStore.getState();
  return structuredClone({
    editor: {
      document: state.document, stories: state.stories, activePageId: state.activePageId,
      pageType: state.pageType, canvasMode: state.canvasMode, smartLayout: state.smartLayout,
      selectedStoryId: state.selectedStoryId, selectedFrameId: state.selectedFrameId,
      selectedFrameIds: state.selectedFrameIds, selectedObjectType: state.selectedObjectType, zoom: state.zoom,
    },
    wizard: wizard.read(), frontTeaser: teaser.read(),
    publisher: { defaults: publisher.defaults, authors: publisher.authors, selectedAuthors: publisher.selectedAuthors },
    teasers: useYouthUpdateTeaserStore.getState().teasers,
    insideAuthors: useYouthUpdateInsideAuthorStore.getState().authors,
    insideRail: useYouthUpdateInsideRailStore.getState().items,
    insideTeasers: useYouthUpdateInsideTeaserLiveStore.getState().items,
  });
}

export async function saveCurrentDraft(name?: string, asNew = false) {
  await flushInlineCopy();
  const { current, scope: currentScope, revision } = useDraftSession.getState();
  const session = captureDraftSession();
  const scope = draftScope(session.editor);
  const identity = (!asNew && currentScope === scope ? current : null) ??
    { id: crypto.randomUUID(), name: name?.trim() || "Newspaper Draft", createdAt: new Date().toISOString() };
  await ensureDraftFontSources(session, activeDraftFontSources());
  const file = await createDraftFile(session, identity);
  downloadDraftFile(file);
  const { metadata } = file;
  pageDrafts.set(scope, metadata);
  const activeScope = draftScope(useEditorStore.getState());
  useDraftSession.setState(state => ({ scope: activeScope, current: pageDrafts.get(activeScope) ?? null,
    dirty: activeScope !== scope || state.revision !== revision }));
  return metadata;
}

export async function prepareDraft(source: string | Blob) {
  const value = typeof source === "string" ? await getDraft(source) : await readDraftFile(source);
  validateDraft(value);
  const archive = await prepareDraftArchive(value);
  const prepared = await deserializePageMintDocument({ ...value, assets: archive.assets, document: archive.document });
  return { ...prepared, resources: archive.bundle, rendererFingerprint: (value as ArchivedDraft).archive?.rendererFingerprint,
    publisherId: (value as ArchivedDraft).archive?.publisherId, metadata: value.metadata };
}

/** All validation and asynchronous work finishes BEFORE this synchronous commit. */
export async function restorePreparedDraft(prepared: Awaited<ReturnType<typeof prepareDraft>>) {
  if (!wizard || !teaser) { prepared.release(); throw new Error("Unable to open this draft."); }
  const revision = useDraftSession.getState().revision;
  const releaseResources = await activateDraftResources(prepared.resources);
  if (useDraftSession.getState().revision !== revision) {
    await releaseResources.rollback(); prepared.release();
    throw new Error("The newspaper changed while opening the draft. Please try again.");
  }
  const { session, metadata } = prepared;
  clearTextMeasurementCache();
  clearHeaderSvgTemplateCache();
  const { editor } = session;
  const selectedStoryId = editor.stories.some(story => story.id === editor.selectedStoryId) ? editor.selectedStoryId : null;
  const activePage = editor.document.pages.find(page => page.id === editor.activePageId)!;
  const selectedFrameIds = editor.selectedFrameIds.filter(id => activePage.frameIds.includes(id) && editor.document.frames[id]);
  // No composition, import, page selection action, or generation action is called here.
  restoring = true;
  try {
    unstable_batchedUpdates(() => {
      advanceDraftRestoreEpoch();
      resetEditorDraftRuntime();
      restoredStories = editor.stories;
      restoredDocument = editor.document;
      restoredStoryIds = new Set(Object.keys(editor.document.stories).concat(editor.stories.map(story => story.id)));
      lastWizard = session.wizard;
      lastTeaser = session.frontTeaser;
      wizard!.restore(session.wizard);
      teaser!.restore(session.frontTeaser);
      usePublisherEditorialAuthorStore.setState(session.publisher);
      useYouthUpdateTeaserStore.setState({ teasers: session.teasers });
      useYouthUpdateInsideAuthorStore.setState({ authors: session.insideAuthors });
      useYouthUpdateInsideRailStore.setState({ items: session.insideRail });
      useYouthUpdateInsideTeaserLiveStore.setState({ items: session.insideTeasers });
      useEditorStore.setState({
        ...editor, selectedStoryId, selectedFrameIds,
        selectedFrameId: selectedFrameIds.includes(editor.selectedFrameId ?? "") ? editor.selectedFrameId : null,
        selectedObjects: [], selectedRichTextRange: null, selectedParagraphIndex: 0,
        typographyEditingScope: "story", editingMode: "none", caretPosition: null,
        selectionBounds: null, placementWarning: null, liveResizePreviewDrawCommands: [],
      });
      const scope = draftScope(editor);
      pageDrafts.clear();
      pageDrafts.set(scope, metadata);
      useDraftSession.setState(state => ({ current: metadata, scope, dirty: false, revision: state.revision + 1, restoreRevision: state.restoreRevision + 1 }));
    });
    releaseAssets?.();
    releaseAssets = () => { prepared.release(); releaseResources(); };
  } finally { restoring = false; }
}
