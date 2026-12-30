"use client";

import { type PanelStory, placeLine, publishedAt } from "@/lib/story";
import { AnotherButton } from "./RandomStory";
import StoryImage, { useStoryImage } from "./StoryImage";

// onAnother is set only for a story the random button opened.
type Props = { story: PanelStory; onAnother?: () => void };

// Title first, photo after: the peek shows the headline, as Google Maps shows a place's name.
export default function SheetStory({ story, onAnother }: Props) {
  const { src: image, reject } = useStoryImage(story);
  const byline = [story.source, publishedAt(story.date)].filter(Boolean).join(" · ");
  const place = placeLine(story);

  return (
    <article className="sheet__story" aria-label={story.title || "Story"}>
      {byline && <p className="panel__byline">{byline}</p>}
      <h2 className="panel__title sheet__title">{story.title}</h2>

      {place && <p className="panel__where">{place}</p>}

      <a className="panel__cta" href={story.url} target="_blank" rel="noopener noreferrer">
        Read The Story
      </a>

      {onAnother && <AnotherButton onClick={onAnother} />}

      <StoryImage className="sheet__image" src={image} onReject={reject} />
    </article>
  );
}
