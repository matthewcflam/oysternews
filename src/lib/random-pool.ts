import { type PanelStory, panelStory } from "./story";
import type { PoolStory, RandomPool } from "./types";

let pending: { url: string; promise: Promise<RandomPool> } | null = null;

// Memoized per URL. A failure is forgotten, so the next tap retries instead of failing forever.
export function loadRandomPool(url: string): Promise<RandomPool> {
  if (pending?.url === url) return pending.promise;
  const promise = fetch(url).then(async (response) => {
    if (!response.ok) throw new Error(`random pool: HTTP ${response.status}`);
    return (await response.json()) as RandomPool;
  });
  pending = { url, promise };
  promise.catch(() => {
    if (pending?.promise === promise) pending = null;
  });
  return promise;
}

// Uniform over countries, then over that country's stories, so the button means "somewhere in
// the world" and the US can't drown out everywhere else. `seen` is a per-session shuffle bag: no
// story repeats until every one has been shown, then it refills.
export function pickRandom(
  pool: RandomPool,
  seen: Set<string>,
  rand: () => number = Math.random
): PoolStory | null {
  const unseenBy = (code: string) => (pool[code] ?? []).filter((story) => !seen.has(story.url));

  let countries = Object.keys(pool).filter((code) => unseenBy(code).length > 0);
  if (countries.length === 0) {
    seen.clear();
    countries = Object.keys(pool).filter((code) => unseenBy(code).length > 0);
    if (countries.length === 0) return null;
  }

  const country = countries[Math.floor(rand() * countries.length)];
  const stories = unseenBy(country);
  const story = stories[Math.floor(rand() * stories.length)];
  seen.add(story.url);
  return story;
}

// Through panelStory, so the link-out allowlist stays the one gate for every story the panel shows.
export const poolPanelStory = (story: PoolStory): PanelStory | null => panelStory(story);
