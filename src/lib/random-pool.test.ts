import { describe, expect, it } from "vitest";
import { pickRandom, poolPanelStory } from "./random-pool";
import type { PoolStory, RandomPool } from "./types";

const story = (url: string, patch: Partial<PoolStory> = {}): PoolStory => ({
  title: "t",
  source: "s",
  url,
  place: "p",
  kind: "PIN",
  date: "20260812110000",
  image: "",
  lat: 1,
  lon: 2,
  minzoom: 4,
  ...patch,
});

// One big country, one small: uniform over countries, not stories.
const POOL: RandomPool = {
  US: Array.from({ length: 99 }, (_, i) => story(`https://us.com/${i}`)),
  TV: [story("https://tv.com/1")],
};

describe("pickRandom", () => {
  it("picks the country first, so a one-story country is as likely as a 99-story one", () => {
    // rand < 0.5 picks the first country key, >= 0.5 the second.
    expect(pickRandom(POOL, new Set(), () => 0.75)?.url).toBe("https://tv.com/1");
    expect(pickRandom(POOL, new Set(), () => 0.25)?.url).toMatch(/^https:\/\/us\.com\//);
  });

  it("is close to uniform over countries across many draws", () => {
    let tv = 0;
    let seed = 1;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 2000; i++) {
      if (pickRandom(POOL, new Set(), rand)?.url.startsWith("https://tv.com")) tv++;
    }
    expect(tv / 2000).toBeGreaterThan(0.45);
    expect(tv / 2000).toBeLessThan(0.55);
  });

  it("never repeats a story until the bag is empty, then refills", () => {
    const pool: RandomPool = { A: [story("a1"), story("a2")], B: [story("b1")] };
    const seen = new Set<string>();
    const first = [1, 2, 3].map(() => pickRandom(pool, seen)?.url);
    expect(new Set(first)).toEqual(new Set(["a1", "a2", "b1"]));

    expect(pickRandom(pool, seen)).not.toBeNull();
    expect(seen.size).toBe(1);
  });

  it("skips a country once all its stories are seen", () => {
    const seen = new Set(["https://tv.com/1"]);
    expect(pickRandom(POOL, seen, () => 0.99)?.url).toMatch(/^https:\/\/us\.com\//);
  });

  it("returns null for an empty pool", () => {
    expect(pickRandom({}, new Set())).toBeNull();
    expect(pickRandom({ US: [] }, new Set())).toBeNull();
  });
});

describe("poolPanelStory", () => {
  it("goes through the panel allowlist: extra fields are not carried", () => {
    const panel = poolPanelStory(story("https://a.com/1"));
    expect(panel).toEqual({
      title: "t",
      source: "s",
      url: "https://a.com/1",
      place: "p",
      kind: "PIN",
      date: "20260812110000",
      image: "",
      more: [],
    });
  });
});
