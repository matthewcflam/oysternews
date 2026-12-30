import type { RandomPool, StoryGroup } from "../src/lib/types.ts";
import { NOT_RENDERED } from "./budget.ts";

// Drawn pins only: containers and budget overflow have no dot, so a random one would land the
// selection triangle on empty map. Every drawn pin is in, whatever its rank.
export function buildRandomPool(groups: StoryGroup[]): RandomPool {
  const pool: RandomPool = {};
  for (const group of groups) {
    if (group.kind !== "PIN" || group.minzoom >= NOT_RENDERED) continue;
    if (!group.countryCode || !group.url) continue;
    const list = pool[group.countryCode] ?? [];
    pool[group.countryCode] = list;
    list.push({
      title: group.title,
      source: group.domain,
      url: group.url,
      place: group.placeName,
      kind: group.kind,
      date: group.newestArticle,
      image: group.image,
      lat: group.lat,
      lon: group.lon,
      minzoom: group.minzoom,
    });
  }
  return pool;
}

export function poolStats(pool: RandomPool): { countries: number; stories: number } {
  const lists = Object.values(pool);
  return {
    countries: lists.length,
    stories: lists.reduce((sum, list) => sum + list.length, 0),
  };
}
