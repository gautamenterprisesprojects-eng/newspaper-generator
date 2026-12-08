"use client";

import "regenerator-runtime/runtime";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { prepareMobileDraftFonts } from "@/lib/drafts/DraftMobileFonts";

const EditorCanvas = dynamic(
  () => import("@/components/editor/EditorCanvas").then((mod) => mod.EditorCanvas),
  {
    ssr: false,
    loading: () => <main className="editor-shell" />,
  },
);

export function EditorCanvasLoader() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const preparation = new URLSearchParams(location.search).get("openDraft") === "1" ? Promise.resolve() : prepareMobileDraftFonts();
    void preparation.then(() => { if (!cancelled) setReady(true); }, () => { if (!cancelled) setError("Unable to load editing fonts. Check your connection and retry, or open a saved draft."); });
    return () => { cancelled = true; };
  }, [attempt]);
  if (ready) return <EditorCanvas />;
  return <main className="editor-shell" aria-busy={!error}>{error ? <div role="alert">{error} <button onClick={() => { setError(""); setAttempt(value => value + 1); }}>Retry</button> <button onClick={() => { const url = new URL(location.href); url.searchParams.set("openDraft", "1"); history.replaceState(null, "", url); setReady(true); }}>Open Draft</button></div> : null}</main>;
}
