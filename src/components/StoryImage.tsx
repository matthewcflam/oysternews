"use client";

import { useState } from "react";
import type { PanelStory } from "@/lib/story";

// Under 200 natural pixels is a tracking beacon or a favicon. Beacons load fine, so onError
// never fires.
const MIN_IMAGE_WIDTH = 200;

// Stores the rejected url, not a boolean: a boolean needs an effect to clear, which flashes
// the flat header for a frame. Returned to the caller so it can drop the frame around a
// rejected image.
export function useStoryImage(story: Pick<PanelStory, "url" | "image">) {
  const [rejectedUrl, setRejectedUrl] = useState("");
  const src = rejectedUrl === story.url ? "" : story.image;
  const reject = () => setRejectedUrl(story.url);
  return { src, reject };
}

type Props = { src: string; onReject: () => void; className: string };

export default function StoryImage({ src, onReject, className }: Props) {
  if (!src) return null;
  return (
    // onError falls back to no image: a hotlinked image can 403 or vanish.
    // biome-ignore lint/performance/noImgElement: publisher CDN URL, avoid Vercel proxy
    <img
      className={className}
      src={src}
      alt=""
      onError={onReject}
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth < MIN_IMAGE_WIDTH) onReject();
      }}
      referrerPolicy="no-referrer"
    />
  );
}
