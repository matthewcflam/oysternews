// Regression: ISSUE-003 — "USA", "US", "UK", "Britain" never ranked their country first
// Found by /qa on 2026-12-29
// Report: .gstack/qa-reports/qa-report-localhost-2026-12-29.md
//
// Runs against the shipped public/place-index.json, not a fixture: the unit fixture carried
// alt "USA" while the real data only has "U.S.A.", so the old test passed and search didn't.

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { normalize, searchablePlaces, searchPlaces } from "./place-search";

const index = JSON.parse(
  readFileSync(path.join(__dirname, "..", "..", "public", "place-index.json"), "utf8")
);
const places = searchablePlaces(index);
const top = (query: string) => searchPlaces(places, query)[0]?.id;

describe("country aliases against the real place index", () => {
  it.each([
    ["USA", "US"],
    ["usa", "US"],
    ["US", "US"],
    ["U.S.", "US"],
    ["UK", "UK"],
    ["U.K.", "UK"],
    ["Britain", "UK"],
    ["Great Britain", "UK"],
    ["UAE", "AE"],
    ["DRC", "CG"],
  ])("'%s' ranks %s first", (query, id) => {
    expect(top(query)).toBe(id);
  });

  it("leaves prefix search for the place the alias shadows intact", () => {
    expect(top("Ukr")).toBe(searchPlaces(places, "Ukraine")[0].id);
    expect(searchPlaces(places, "Uşak").map((p) => p.name)).toContain("Uşak");
  });

  it("drops periods so dotted and undotted spellings meet", () => {
    expect(normalize("U.S.A.")).toBe("usa");
    expect(normalize("St. Gallen")).toBe(normalize("St Gallen"));
  });
});
