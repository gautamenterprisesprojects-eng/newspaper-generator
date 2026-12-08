import { cleanNewswireText } from "@/lib/newswire";

/**
 * Urdu-correct counterparts to the sentence helpers in src/lib/newswire.ts.
 *
 * Those helpers are Devanagari/Latin only, and reusing them on Urdu copy is
 * silently wrong in two ways that were confirmed against the live feed:
 *
 *   1. Their terminal-punctuation class is `[।॥.!?]`, which does NOT contain
 *      the Urdu full stop `۔` (U+06D4). Urdu sentences therefore look
 *      unterminated, so trimToNearestFullStop finds no boundary and cuts
 *      mid-sentence.
 *   2. detectScript counts Devanagari characters against Latin ones and
 *      returns "devanagari" on a tie. Urdu has neither, so 0 >= 0 makes every
 *      Urdu string "Devanagari" and ensureEndsWithFullStop appends a danda —
 *      ` ।` glued onto the end of Urdu prose, in every paragraph.
 *
 * cleanNewswireText itself is script-agnostic (whitespace only) and is reused.
 */

/** U+06D4 ARABIC FULL STOP, U+061F ARABIC QUESTION MARK, plus shared marks. */
const URDU_TERMINALS = "۔؟!?.";
const URDU_TERMINAL_AT_END = /[۔؟!?.]\s*$/u;
const URDU_TERMINAL_ANYWHERE = /[\s\S]*[۔؟!?.]/u;
const URDU_TERMINAL_FIRST = /^[\s\S]*?[۔؟!?.]/u;

/** Arabic-script range, covering the Urdu-specific extensions. */
export const isUrduText = (text: string) => {
  const arabic = (text.match(/[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/gu) ?? []).length;
  const other = (text.match(/[A-Za-zऀ-ॿ]/gu) ?? []).length;
  return arabic > 0 && arabic >= other;
};

export const urduEnsureEndsWithFullStop = (text: string): string => {
  const trimmed = cleanNewswireText(text);
  if (!trimmed) return "";
  if (URDU_TERMINAL_AT_END.test(trimmed)) return trimmed;
  return `${trimmed}۔`;
};

/**
 * Trim to roughly `targetWords`, landing on a sentence boundary.
 *
 * Mirrors the shape of trimToNearestFullStop — prefer a boundary inside the
 * subset when it is not absurdly short, else run on to the next boundary —
 * but against Urdu terminals. Urdu words are space-separated like Latin, so
 * the word-splitting carries over unchanged.
 */
export const urduTrimToNearestFullStop = (text: string, targetWords?: number): string => {
  const cleaned = cleanNewswireText(text);
  if (!cleaned) return "";
  if (!targetWords || targetWords <= 0) return urduEnsureEndsWithFullStop(cleaned);

  const words = cleaned.split(/\s+/u);
  if (words.length <= targetWords) return urduEnsureEndsWithFullStop(cleaned);

  const subset = words.slice(0, targetWords).join(" ");
  const remainder = words.slice(targetWords).join(" ");

  const lastMatch = subset.match(URDU_TERMINAL_ANYWHERE);
  if (lastMatch && lastMatch[0].trim().split(/\s+/u).length >= Math.min(25, targetWords * 0.35)) {
    return urduEnsureEndsWithFullStop(lastMatch[0].trim());
  }

  const nextMatch = remainder.match(URDU_TERMINAL_FIRST);
  if (nextMatch) {
    return urduEnsureEndsWithFullStop(`${subset} ${nextMatch[0].trim()}`.trim());
  }

  return urduEnsureEndsWithFullStop(subset);
};

/**
 * Strip a trailing photo-caption sentence from body copy.
 *
 * The Hindi feed marks these with "फोटो:" / "तस्वीर:"; the Urdu translations
 * carry "تصویر:" and "فوٹو:" in the same position.
 */
const URDU_CAPTION_LEAD = /(?:^|[۔\n])\s*(?:تصویر|فوٹو|تصاویر)\s*[:：]\s*[\s\S]*$/u;

export const urduStripPhotoCaption = (text: string): string =>
  cleanNewswireText(text).replace(URDU_CAPTION_LEAD, "").trim();

export const urduExtractPhotoCaption = (text: string): string => {
  const match = cleanNewswireText(text).match(URDU_CAPTION_LEAD);
  if (!match) return "";
  return match[0].replace(/^[۔\n\s]*(?:تصویر|فوٹو|تصاویر)\s*[:：]\s*/u, "").trim();
};

export const URDU_TERMINAL_CHARS = URDU_TERMINALS;
