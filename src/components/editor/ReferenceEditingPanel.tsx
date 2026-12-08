"use client";
import type { ReactNode } from "react";
import type { StoryFrame } from "@/types/editor";
import styles from "./ReferenceEditingPanel.module.css";

export function ReferenceEditingPanel({ stories, selectedStoryId, onSelect, onClose, children }: { stories: StoryFrame[]; selectedStoryId: string | null; onSelect: (id: string) => void; onClose: () => void; children: ReactNode }) {
  return <section className={styles.panel} aria-label="Article editing controls">
    <header className={styles.header}><strong>बॉक्स संपादित करें</strong><button type="button" onClick={onClose} aria-label="Close article editing controls">बंद करें</button></header>
    <label className={styles.picker}><span>Article</span><select aria-label="Article to edit" value={selectedStoryId ?? ""} onChange={e => onSelect(e.target.value)}>{stories.map((story, index) => <option key={story.id} value={story.id}>Box {story.templateStoryNumber ?? index + 1} — {story.name ?? "Article"}</option>)}</select></label>
    <div className={styles.content}>{children}</div>
  </section>;
}
