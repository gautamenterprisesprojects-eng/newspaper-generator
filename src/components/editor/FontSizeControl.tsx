"use client";

import { memo, useEffect, useRef, useState } from "react";

/** Keep a typing draft so clearing the field or entering decimals never applies
 * an intermediate minimum size to a live story. Buttons and arrows commit now. */
export const FontSizeControl = memo(function FontSizeControl({
  value, min = 1, max = 200, step = 1, preservePrecision = false, onChange,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  preservePrecision?: boolean;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const draftRef = useRef(String(value));
  const committedRef = useRef(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const setValue = (text: string) => { draftRef.current = text; setDraft(text); };

  useEffect(() => {
    committedRef.current = value;
    draftRef.current = String(value);
    setDraft(String(value));
  }, [value]);

  const commit = (candidate = draftRef.current) => {
    const parsed = candidate.trim() ? Number(candidate) : NaN;
    if (!Number.isFinite(parsed)) { setValue(String(committedRef.current)); return; }
    const bounded = Math.min(max, Math.max(min, parsed));
    const next = preservePrecision ? bounded : Math.round(bounded * 100) / 100;
    setValue(String(next));
    if (next !== committedRef.current) {
      committedRef.current = next;
      onChange(next);
    }
  };
  const delta = (amount: number) => {
    const parsed = draftRef.current.trim() ? Number(draftRef.current) : NaN;
    // Round arithmetic noise, retaining the native reference size's precision.
    commit(String(Number(((Number.isFinite(parsed) ? parsed : committedRef.current) + amount).toFixed(10))));
  };

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onWheel = (event: WheelEvent) => {
      if (document.activeElement !== input || event.deltaY === 0) return;
      event.preventDefault();
      delta(event.deltaY < 0 ? step : -step);
    };
    input.addEventListener("wheel", onWheel, { passive: false });
    return () => input.removeEventListener("wheel", onWheel);
  });

  return <div className="font-size-control">
    <button type="button" aria-label="Decrease font size" disabled={Number(draft) <= min && draft !== ""} onMouseDown={e => e.preventDefault()} onClick={() => delta(-step)}>-</button>
    <input ref={inputRef} type="number" aria-label="Font size" min={min} max={max} step="any" value={draft}
      onChange={e => setValue(e.target.value)} onBlur={() => commit()}
      onKeyDown={e => {
        if (e.key === "Enter") { e.preventDefault(); commit(); }
        if (e.key === "Escape") { e.preventDefault(); setValue(String(committedRef.current)); }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          delta((e.ctrlKey ? .5 : e.shiftKey ? 5 : step) * (e.key === "ArrowUp" ? 1 : -1));
        }
      }} />
    <button type="button" aria-label="Increase font size" disabled={Number(draft) >= max} onMouseDown={e => e.preventDefault()} onClick={() => delta(step)}>+</button>
  </div>;
});
