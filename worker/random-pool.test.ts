import { describe, expect, it } from "vitest";
import type { StoryGroup } from "../src/lib/types.ts";
import { NOT_RENDERED } from "./budget.ts";
import { buildRandomPool, poolStats } from "./random-pool.ts";

function group(patch: Partial<StoryGroup> = {}): StoryGroup {
  return {
    id: "g",
    title: "A headline",
    image: "https://a.com/i.jpg",
    url: "https://a.com/1",
    domain: "a.com",
    lat: 1,
    lon: 2,
    kind: "PIN",
    countryCode: "US",
    regionId: "",
    adm1: "",
    placeName: "Austin, Texas, United States",
    distinctDomains: 1,
    distinctSourceCountries: 1,
    salience: 1,
    tier1Fresh: false,
    newestTier1: "",
    newestArticle: "20260812110000",
    minzoom: 3,
    ...patch,
  };
}

describe("buildRandomPool", () => {
  it("groups drawn pins by country with only the panel's fields plus position", () => {
    const pool = buildRandomPool([
      group({ url: "https://a.com/1" }),
      group({ url: "https://a.com/2", countryCode: "FR", minzoom: 9 }),
    ]);

    expect(Object.keys(pool).sort()).toEqual(["FR", "US"]);
    expect(pool.US).toEqual([
      {
        title: "A headline",
        source: "a.com",
        url: "https://a.com/1",
        place: "Austin, Texas, United States",
        kind: "PIN",
        date: "20260812110000",
        image: "https://a.com/i.jpg",
        lat: 1,
        lon: 2,
        minzoom: 3,
      },
    ]);
    expect(pool.FR[0].minzoom).toBe(9);
  });

  it("leaves out containers and budget overflow, which have no dot", () => {
    const pool = buildRandomPool([
      group({ kind: "CONTAINER" }),
      group({ minzoom: NOT_RENDERED }),
      group({ countryCode: "" }),
    ]);
    expect(pool).toEqual({});
  });

  it("keeps a low-ranked pin: random ignores salience", () => {
    const pool = buildRandomPool([group({ salience: 0, minzoom: 12 })]);
    expect(poolStats(pool)).toEqual({ countries: 1, stories: 1 });
  });
});
