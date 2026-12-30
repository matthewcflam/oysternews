import { describe, expect, it } from "vitest";
import { distinctHeadlines, duplicateHeadlines } from "./judge-draw-id.ts";

const rec = (title: string, url: string) => ({ title, url });

describe("distinctHeadlines", () => {
  it("keeps the first record of each syndicated headline, in order", () => {
    const records = [
      rec("Life goes on in Havana the day after", "a"),
      rec("Tucson jets collide", "b"),
      rec("Life goes on in Havana, the day after!", "c"),
    ];
    expect(distinctHeadlines(records).map((r) => r.url)).toEqual(["a", "b"]);
  });

  it("drops headlines already in an earlier draw", () => {
    const prior = new Set(["life goes on in havana the day after"]);
    expect(distinctHeadlines([rec("Life goes on in Havana the day after", "z")], prior)).toEqual(
      []
    );
  });

  it("does not mutate the prior set", () => {
    const prior = new Set<string>();
    distinctHeadlines([rec("A story", "a")], prior);
    expect(prior.size).toBe(0);
  });
});

describe("duplicateHeadlines", () => {
  it("names each headline that appears more than once", () => {
    expect(duplicateHeadlines([rec("A b", "1"), rec("a, b", "2"), rec("C", "3")])).toEqual(["a b"]);
  });
});
