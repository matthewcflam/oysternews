"use client";

import { type ReactNode, useRef, useState } from "react";

export type Snap = "peek" | "half" | "full";

type Props = {
  // What the sheet is showing. A new key raises the sheet to half; null drops it to peek.
  openKey: string | null;
  label: string;
  // Shown as a close button when set: returns the sheet to its resting content.
  onClose?: () => void;
  children: ReactNode;
};

// How far a press must travel before it becomes a drag; below this it's a tap.
const DRAG_SLOP = 6;
// px/ms. A release faster than this moves one snap in the flick's direction.
const FLICK_SPEED = 0.5;

const ORDER: Snap[] = ["peek", "half", "full"];

const defaultSnap = (key: string | null): Snap => (key ? "half" : "peek");

// Visible heights, measured at drag time: the URL bar changes the viewport under us.
function snapHeights(sheet: HTMLElement): Record<Snap, number> {
  const parent = sheet.offsetParent as HTMLElement | null;
  const viewport = parent?.clientHeight ?? window.innerHeight;
  const peek = parseFloat(getComputedStyle(sheet).getPropertyValue("--sheet-peek")) || 128;
  return { peek, half: viewport * 0.5, full: sheet.offsetHeight };
}

export default function BottomSheet({ openKey, label, onClose, children }: Props) {
  // Stores which key the snap belongs to, not a bare snap: a new story then opens at half
  // without an effect resetting it a frame late (the same pattern as MapView's collapsedKey).
  const [stored, setStored] = useState<{ key: string | null; snap: Snap }>({
    key: openKey,
    snap: defaultSnap(openKey),
  });
  const snap = stored.key === openKey ? stored.snap : defaultSnap(openKey);
  const setSnap = (next: Snap) => setStored({ key: openKey, snap: next });

  const sheetRef = useRef<HTMLElement>(null);
  const drag = useRef<{
    pointer: number;
    startY: number;
    startVisible: number;
    heights: Record<Snap, number>;
    lastY: number;
    lastT: number;
    speed: number;
    dragging: boolean;
  } | null>(null);

  const onPointerDown = (event: React.PointerEvent) => {
    const sheet = sheetRef.current;
    if (!sheet || !event.isPrimary || event.button !== 0) return;
    // At full the body scrolls; only the grab strip drags from there.
    const fromBody = (event.target as HTMLElement).closest(".sheet__body");
    if (snap === "full" && fromBody) return;

    const parent = sheet.offsetParent as HTMLElement | null;
    const bottom = parent?.getBoundingClientRect().bottom ?? window.innerHeight;
    drag.current = {
      pointer: event.pointerId,
      startY: event.clientY,
      startVisible: bottom - sheet.getBoundingClientRect().top,
      heights: snapHeights(sheet),
      lastY: event.clientY,
      lastT: event.timeStamp,
      speed: 0,
      dragging: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const state = drag.current;
    const sheet = sheetRef.current;
    if (!state || !sheet || event.pointerId !== state.pointer) return;

    const dy = event.clientY - state.startY;
    if (!state.dragging) {
      if (Math.abs(dy) < DRAG_SLOP) return;
      // Captured only once it's a drag, so a tap on a link or button still clicks it.
      state.dragging = true;
      try {
        sheet.setPointerCapture(event.pointerId);
      } catch {
        // The pointer already ended; the drag still works without capture.
      }
      sheet.dataset.dragging = "true";
    }

    const dt = event.timeStamp - state.lastT;
    if (dt > 0) state.speed = (event.clientY - state.lastY) / dt;
    state.lastY = event.clientY;
    state.lastT = event.timeStamp;

    const { peek, full } = state.heights;
    const visible = Math.min(full, Math.max(peek, state.startVisible - dy));
    // Straight to the node: a re-render per pointermove would drop frames under MapLibre.
    sheet.style.transform = `translateY(${full - visible}px)`;
  };

  const endDrag = (event: React.PointerEvent) => {
    const state = drag.current;
    const sheet = sheetRef.current;
    if (!state || !sheet || event.pointerId !== state.pointer) return;
    drag.current = null;
    if (!state.dragging) return;

    const visible = state.startVisible - (event.clientY - state.startY);
    let next: Snap;
    if (Math.abs(state.speed) > FLICK_SPEED) {
      // Positive speed is downward. Step one snap from wherever the sheet now sits.
      const below = [...ORDER].reverse().find((s) => state.heights[s] <= visible) ?? "peek";
      const above = ORDER.find((s) => state.heights[s] >= visible) ?? "full";
      next = state.speed > 0 ? below : above;
      if (next === snap) {
        const at = ORDER.indexOf(snap) + (state.speed > 0 ? -1 : 1);
        next = ORDER[Math.min(ORDER.length - 1, Math.max(0, at))];
      }
    } else {
      next = ORDER.reduce((best, s) =>
        Math.abs(state.heights[s] - visible) < Math.abs(state.heights[best] - visible) ? s : best
      );
    }

    // Cleared in the same task as the state update, so the transition runs from the drag
    // position to the new snap instead of jumping back to the old one first.
    sheet.style.transform = "";
    delete sheet.dataset.dragging;
    setSnap(next);
  };

  const toggle = () => setSnap(snap === "peek" ? "half" : "peek");

  // Keyboard and screen-reader focus can land on a row below the screen edge, which no tap can
  // reach. Open to full, where the body scrolls, and bring the row into view there.
  const onFocus = (event: React.FocusEvent) => {
    const sheet = sheetRef.current;
    const target = event.target as HTMLElement;
    if (!sheet || snap === "full" || !target.closest(".sheet__body")) return;
    const bottom = (sheet.offsetParent as HTMLElement | null)?.getBoundingClientRect().bottom;
    if (target.getBoundingClientRect().bottom <= (bottom ?? window.innerHeight)) return;
    setSnap("full");
    requestAnimationFrame(() => target.scrollIntoView({ block: "nearest" }));
  };

  return (
    <section
      ref={sheetRef}
      className="sheet"
      data-snap={snap}
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onFocus={onFocus}
    >
      <button
        type="button"
        className="sheet__grab"
        onClick={toggle}
        aria-expanded={snap !== "peek"}
        aria-label={snap === "peek" ? "Expand sheet" : "Collapse sheet"}
      >
        <span className="sheet__handle" aria-hidden="true" />
      </button>

      {onClose && (
        <button type="button" className="sheet__close" onClick={onClose} aria-label="Close">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
      )}

      <div className="sheet__body">{children}</div>
    </section>
  );
}
