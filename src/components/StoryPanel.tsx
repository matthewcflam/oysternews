"use client";

import { type PanelStory, placeLine, publishedAt } from "@/lib/story";
import PanelTab from "./PanelTab";
import { AnotherButton } from "./RandomStory";
import StoryImage, { useStoryImage } from "./StoryImage";

export type StoryPanelProps = {
  story: PanelStory;
  collapsed: boolean;
  onToggle: () => void;
  // Set only for a story the random button opened.
  onAnother?: () => void;
};

const SCROLL_ID = "story-panel-content";

export default function StoryPanel({ story, collapsed, onToggle, onAnother }: StoryPanelProps) {
  const { src: image, reject } = useStoryImage(story);

  // One clock reading for the whole panel, so rows never disagree across a minute boundary.
  const now = Date.now();
  const time = publishedAt(story.date, now);

  const byline = [story.source, time].filter(Boolean).join(" · ");

  const place = placeLine(story);

  return (
    <aside
      className="panel panel--story"
      data-collapsed={collapsed}
      aria-label={story.title || "Story"}
    >
      {/* `.panel` carries the shadow; this element clips. One element cannot both overflow and clip. */}
      <div className="panel__scroll" id={SCROLL_ID} inert={collapsed}>
        <header className={`panel__hero${image ? " panel__hero--image" : ""}`}>
          <StoryImage className="panel__image" src={image} onReject={reject} />
        </header>

        <div className="panel__body">
          {byline && <p className="panel__byline">{byline}</p>}

          <h2 className="panel__title">{story.title}</h2>

          {place && <p className="panel__where">{place}</p>}

          <a className="panel__cta" href={story.url} target="_blank" rel="noopener noreferrer">
            Read The Story
          </a>

          {onAnother && <AnotherButton onClick={onAnother} />}
        </div>
      </div>

      <PanelTab collapsed={collapsed} onToggle={onToggle} controls={SCROLL_ID} />
    </aside>
  );
}
