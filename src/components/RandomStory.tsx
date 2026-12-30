"use client";

import PanelTab from "./PanelTab";

// idle: ready to roll (the pool loads on first tap). unavailable: the manifest predates the pool.
export type RandomStatus = "idle" | "loading" | "failed" | "unavailable";

export type RandomStoryContentProps = {
  status: RandomStatus;
  onSurprise: () => void;
};

const NOTE: Record<RandomStatus, string> = {
  idle: "One tap flies you to a story from somewhere in the world, picked at random rather than by how big it is.",
  loading:
    "One tap flies you to a story from somewhere in the world, picked at random rather than by how big it is.",
  failed: "Random stories couldn't load. Try again, or tap a pin or headline on the map.",
  unavailable:
    "Random stories arrive with the next map update. Until then, tap a pin or a headline on the map.",
};

// Shell-less, like RegionContent, so the mobile sheet's resting slot and the desktop panel share it.
export function RandomStoryContent({ status, onSurprise }: RandomStoryContentProps) {
  return (
    <div className="sheet__story sheet__random">
      <div className="sheet__top">
        <div className="sheet__ident">
          <p className="panel__byline">Off the algorithm</p>
          <h2 className="sheet__random-title">Random story</h2>
        </div>
        <button
          type="button"
          className="sheet__random-btn"
          onClick={onSurprise}
          disabled={status === "loading" || status === "unavailable"}
        >
          {status === "loading" ? "Loading…" : "Surprise me"}
        </button>
      </div>

      <p className="panel__note sheet__random-note" aria-live="polite">
        {NOTE[status]}
      </p>
    </div>
  );
}

const SCROLL_ID = "random-panel-content";

// The desktop resting panel: what shows on the left when nothing is selected.
export default function RandomPanel({
  collapsed,
  onToggle,
  ...content
}: RandomStoryContentProps & { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside className="panel panel--random" data-collapsed={collapsed} aria-label="Random story">
      <div className="panel__scroll" id={SCROLL_ID} inert={collapsed}>
        <RandomStoryContent {...content} />
      </div>

      <PanelTab collapsed={collapsed} onToggle={onToggle} controls={SCROLL_ID} />
    </aside>
  );
}

// Shown under "Read The Story" only when the open story came from the random button.
export function AnotherButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="panel__another" onClick={onClick}>
      Another random story
    </button>
  );
}
