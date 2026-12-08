"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FolderOpen, Save } from "lucide-react";
import { listDrafts } from "@/lib/drafts/DraftService";
import { DRAFT_FILE_ACCEPT } from "@/lib/drafts/DraftFile";
import { prepareDraft, restorePreparedDraft, saveCurrentDraft, useDraftSession } from "@/lib/drafts/DraftSession";
import type { DraftMetadata } from "@/lib/drafts/DraftDocument";
import { usePublisherEditorialAuthorStore } from "@/store/publisherEditorialAuthorStore";
import styles from "./DraftControls.module.css";
import { DRAFT_RENDERER_FINGERPRINT } from "@/lib/drafts/DraftRendererVersion";
import { useEditorStore } from "@/store/editorStore";

function DraftDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return createPortal(
    <dialog ref={ref} className={styles.dialog} aria-label={title}
      onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => event.stopPropagation()}>
      <h2>{title}</h2>{children}
    </dialog>, document.body,
  );
}

export function DraftControls({ disabled = false }: { disabled?: boolean }) {
  const current = useDraftSession(state => state.current);
  const dirty = useDraftSession(state => state.dirty);
  const [dialog, setDialog] = useState<"save" | "open" | "unsaved" | "compatibility" | null>(null);
  const [name, setName] = useState("");
  const [saveAsNew, setSaveAsNew] = useState(false);
  const [drafts, setDrafts] = useState<DraftMetadata[]>([]);
  const [pendingSource, setPendingSource] = useState<string | File | null>(null);
  const [pendingDownloaded, setPendingDownloaded] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [showLegacy, setShowLegacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const hydrated = usePublisherEditorialAuthorStore(state => state.hydrated);
  const [profileRequired, setProfileRequired] = useState(false);
  const autoOpened = useRef(false);
  const profileLoading = profileRequired && !hydrated;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const required = Boolean(params.get("publisherId") && params.get("authToken"));
    setProfileRequired(required);
    if (params.get("openDraft") === "1" && (!required || hydrated) && !autoOpened.current) {
      autoOpened.current = true;
      setDialog("open");
    }
  }, [hydrated]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  function lock(value: boolean) { busyRef.current = value; setBusy(value); }
  function close() { if (!busyRef.current) { setDialog(null); setPendingSource(null); setPendingDownloaded(false); setError(""); } }
  function firstSave(asNew = false) {
    const editor = useEditorStore.getState();
    const page = editor.document.pages.find(page => page.id === editor.activePageId);
    setSaveAsNew(asNew);
    setName(asNew && current ? `${current.name} - Copy`.slice(0, 160) : `Newspaper Draft - ${new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())} - Page ${page?.pageNumber ?? 1}`);
    setError(""); setDialog("save");
  }

  async function openTarget(source: string | File, discard = false, allowRendererDifference = false) {
    if (busyRef.current) return;
    if (useDraftSession.getState().dirty && !discard) {
      setPendingSource(source); setPendingDownloaded(false); setError(""); setDialog("unsaved"); return;
    }
    const revision = useDraftSession.getState().revision;
    lock(true); setError("");
    try {
      const prepared = await prepareDraft(source);
      const publisher = new URLSearchParams(location.search).get("publisherId");
      if (((prepared.rendererFingerprint && prepared.rendererFingerprint !== DRAFT_RENDERER_FINGERPRINT) || (prepared.publisherId && prepared.publisherId !== publisher)) && !allowRendererDifference) {
        prepared.release(); setPendingSource(source); setDialog("compatibility"); return;
      }
      // A late request/editor update while loading needs fresh consent.
      if (useDraftSession.getState().revision !== revision) {
        prepared.release(); setPendingSource(source); setPendingDownloaded(false); setDialog("unsaved"); return;
      }
      await restorePreparedDraft(prepared);
      setDialog(null); setPendingSource(null); setPendingDownloaded(false); setFile(null); setMessage("Draft opened successfully");
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "";
      setError(detail.includes("version") ? detail : "Unable to open this draft.");
    } finally { lock(false); }
  }

  async function save(openAfter?: string | File, asNew = false) {
    if (busyRef.current) return;
    lock(true); setError("");
    try {
      await saveCurrentDraft(name, asNew);
      setMessage("Draft download started");
      if (openAfter) { setPendingSource(openAfter); setPendingDownloaded(true); setDialog("unsaved"); }
      else setDialog(null);
    } catch (caught) {
      setError(`Unable to save this draft. ${caught instanceof Error ? caught.message : "Please try again."}`);
    } finally { lock(false); }
    // A download can be cancelled in the browser's save dialog. The user
    // explicitly continues after keeping the file before replacing this session.
  }

  function showFileDialog() {
    setDialog("open"); setError(""); setFile(null); setShowLegacy(false); setDrafts([]);
  }

  async function showDrafts() {
    if (busyRef.current) return;
    setShowLegacy(true); setError(""); setDrafts([]); lock(true);
    try { setDrafts(await listDrafts()); }
    catch { setError("Unable to read saved drafts. Please check browser storage and try again."); }
    finally { lock(false); }
  }

  const date = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const errorNotice = error ? <p role="alert" className={styles.error}>{error}</p> : null;
  return <>
    <button type="button" className={`publisher-action-button ${styles.button}`} disabled={disabled || busy}
      onClick={() => { setPendingSource(null); if (current) void save(); else firstSave(); }}>
      <Save size={20} /><span>Save Draft</span>
    </button>
    <button type="button" className={`publisher-action-button ${styles.button}`} disabled={disabled || busy || profileLoading} onClick={showFileDialog}
      title={profileLoading ? "Preparing editor…" : undefined}>
      <FolderOpen size={20} /><span>Open Draft</span>
    </button>
    <span className={styles.status} role="status" title={current?.name}>
      {current ? `${current.name} • ${dirty ? "Unsaved changes" : "Saved to file"}` : dirty ? "Unsaved changes" : ""}
      {message ? <span className={styles.notice}>{message}</span> : null}
      {current ? <button type="button" className={styles.saveAs} disabled={disabled || busy}
        onClick={() => { setPendingSource(null); firstSave(true); }}>Save As New Draft</button> : null}
      {!dialog ? errorNotice : null}
    </span>
    {dialog === "save" ? <DraftDialog title="Save Newspaper Draft" onClose={close}>
      <form onSubmit={event => { event.preventDefault(); if (name.trim()) void save(pendingSource ?? undefined, saveAsNew); }}>
        <label className={styles.field}>Draft Name:
          <input autoFocus value={name} maxLength={160} required disabled={busy} onChange={event => setName(event.target.value)} />
        </label>
        <p>Save an editable copy to your device, including text, images and fonts.</p>
        {errorNotice}
        <div className={styles.actions}><button type="button" onClick={close} disabled={busy}>Cancel</button>
          <button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save Draft"}</button></div>
      </form>
    </DraftDialog> : null}
    {dialog === "compatibility" ? <DraftDialog title="Draft compatibility" onClose={close}>
      <p>This archive uses a different PageMint renderer or publisher context. For an exact match, use the matching PageMint version and publisher. Opening here keeps the editable data, but its appearance may differ.</p>
      {errorNotice}<div className={styles.actions}>
        <button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button type="button" disabled={busy} onClick={() => { if (pendingSource) void openTarget(pendingSource, true, true); }}>Open Anyway</button>
      </div>
    </DraftDialog> : null}
    {dialog === "open" ? <DraftDialog title="Open Newspaper Draft" onClose={close}>
      <p>Choose an editable .pagemint file from your device. The file stays on your device.</p>
      <label className={styles.field}>Draft File:
        <input type="file" accept={DRAFT_FILE_ACCEPT} disabled={busy} onChange={event => { setFile(event.target.files?.[0] ?? null); setError(""); }} />
      </label>
      {busy ? <p role="status">Opening draft…</p> : null}
      <div className={styles.actions}>
        <button type="button" onClick={() => void showDrafts()} disabled={busy}>Earlier browser drafts</button>
        <button type="button" onClick={() => { if (file) void openTarget(file); }} disabled={busy || profileLoading || !file}>Open Draft</button>
      </div>
      {showLegacy ? <p>These drafts were saved in this browser by the earlier version. Open one, then Save Draft to download it as a file.</p> : null}
      {showLegacy && !busy && !drafts.length && !error ? <p>No earlier browser drafts.</p> : null}
      <div className={styles.list}>
        {drafts.map(draft => <article key={draft.id} className={styles.row}>
          <div><strong>{draft.name}</strong>
            <small>Last modified: {date(draft.updatedAt)}</small><small>Created: {date(draft.createdAt)}</small>
            <small>{draft.pageCount} {draft.pageCount === 1 ? "page" : "pages"}{draft.edition ? ` • ${draft.edition}` : ""}</small>
          </div>
          <button type="button" disabled={busy} aria-label={`Open ${draft.name}`} onClick={() => void openTarget(draft.id)}>Open</button>
        </article>)}
      </div>
      {errorNotice}<div className={styles.actions}><button type="button" onClick={close} disabled={busy}>Cancel</button></div>
    </DraftDialog> : null}
    {dialog === "unsaved" ? <DraftDialog title="Unsaved changes" onClose={close}>
      <p>{pendingDownloaded
        ? "Your current draft download has started. Finish saving the file, then continue opening the selected draft."
        : "You have unsaved changes. Opening another draft will replace the current editing session."}</p>
      {errorNotice}
      <div className={styles.actions}>
        <button type="button" onClick={close} disabled={busy}>Cancel</button>
        {!pendingDownloaded ? <button type="button" disabled={busy} onClick={() => { if (current) void save(pendingSource ?? undefined); else firstSave(); }}>Save Current Draft</button> : null}
        <button type="button" disabled={busy} onClick={() => { if (pendingSource) void openTarget(pendingSource, true); }}>{pendingDownloaded ? "Continue Opening Draft" : "Open Without Saving"}</button>
      </div>
    </DraftDialog> : null}
  </>;
}
