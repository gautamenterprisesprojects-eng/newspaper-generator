"use client";

import { Type, X } from "lucide-react";
import type { ArticleLayout, StoryFrame, StoryTypographySettings } from "@/types/editor";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { FontSizeControl } from "./FontSizeControl";
import { HeadlineFontFamilyControl } from "./HeadlineFontFamilyControl";
import styles from "./TextFormattingPanel.module.css";
import { HorizontalScaleControl } from "./HorizontalScaleControl";
import { isReferenceTemplate, withReferenceHorizontalScale } from "@/engines/ReferenceEditing/ReferenceEditingModel";
import type { ReferenceEdits } from "@/engines/ReferenceEditing/ReferenceEditingTypes";

export type FormattingTarget = "headline" | "subheadline" | "body";

export function TextFormattingPanel({ stories, story, layout, target, onStoryChange, onTargetChange, onTypographyChange, onReferenceChange, onClose }: {
  stories: StoryFrame[];
  story: StoryFrame;
  layout: ArticleLayout;
  target: FormattingTarget;
  onStoryChange: (id: string) => void;
  onTargetChange: (target: FormattingTarget) => void;
  onTypographyChange: <Key extends keyof StoryTypographySettings>(key: Key, value: StoryTypographySettings[Key]) => void;
  onClose: () => void;
  onReferenceChange?: (edits: ReferenceEdits) => void;
}) {
  const firstBodyLine = layout.body.columns.find(column =>
    (!column.referenceStreamKey || column.referenceStreamKey === "main") && column.lines.length > 0,
  )?.lines[0];
  const renderedSize = target === "body" ? firstBodyLine?.style.fontSize ?? story.articleData.referenceEdits?.horizontalScaleFontSize?.body ?? story.bodyFontSize : layout[target].style.fontSize;
  const size = story.fontSizeOverrides?.[target] ?? renderedSize;
  const fontSizeKey = target === "headline" ? "headlineFontSize" : target === "subheadline" ? "subheadlineFontSize" : "bodyFontSize";

  return (
    <section className={styles.panel} role="dialog" aria-label="Font and size controls">
      <header className={styles.header}>
        <strong><Type size={18} aria-hidden="true" /> Font / Size</strong>
        <button type="button" aria-label="Close font controls" onClick={onClose}><X size={18} /></button>
      </header>
      <div className={styles.content}>
        <label className={styles.field}>
          <span>Article</span>
          <select aria-label="Article to format" value={story.id} onChange={event => onStoryChange(event.target.value)}>
            {stories.map((item, index) => <option key={item.id} value={item.id}>Box {item.templateStoryNumber ?? index + 1} — {item.name || richTextToPlainText(item.articleData.headline).slice(0, 64) || "Article"}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          <span>Text</span>
          <select aria-label="Text to format" value={target} onChange={event => onTargetChange(event.target.value as FormattingTarget)}>
            <option value="headline">Headline</option>
            {layout.subheadline.text.trim() ? <option value="subheadline">Subheadline</option> : null}
            <option value="body">Body text</option>
          </select>
        </label>
        {target === "headline" ? <label className={styles.field}>
          <span>Headline font</span>
          <HeadlineFontFamilyControl value={story.headlineFontFamily} text={richTextToPlainText(story.articleData.headline)} onChange={family => onTypographyChange("headlineFontFamily", family)} />
        </label> : null}
        <div className={styles.field}>
          <span>Font size (pt)</span>
          <FontSizeControl key={`${story.id}:${target}`} value={size} min={1} max={Math.max(200, size)} step={target === "body" ? .1 : 1} preservePrecision onChange={value => onTypographyChange(fontSizeKey, value)} />
        </div>
        {isReferenceTemplate(story.compositionSettings.editorialTemplateId) && onReferenceChange ? <div className={styles.field}>
          <span>Horizontal scale (%)</span>
          <HorizontalScaleControl value={story.articleData.referenceEdits?.horizontalScale?.[target] ?? 100}
            onChange={value => onReferenceChange(withReferenceHorizontalScale(story.articleData, target, value, layout))} />
          <p className={styles.hint}>100% normal width. Alt + click changes 1%. Ctrl/Cmd + [ or ] changes 5%.</p>
        </div> : null}
        {isReferenceTemplate(story.compositionSettings.editorialTemplateId) && (target === "body"
          ? layout.body.columns.filter(column => !column.referenceStreamKey || column.referenceStreamKey === "main").at(-1)?.overflow
          : layout[target].overflow) ? <p role="status">Text exceeds the frame. Reduce the scale or edit the text.</p> : null}
        <p className={styles.hint}>Use + / −, or type a size and press Enter. Changes apply to the selected article.</p>
      </div>
    </section>
  );
}
