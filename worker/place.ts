import type { Article, GdeltLocation, Placement } from "../src/lib/types.ts";
import { ADM1_TYPES, CITY_TYPES, LOCATION_COUNTRY } from "../src/lib/types.ts";
import type { RefData } from "./refdata.ts";

const CITY = new Set<number>(CITY_TYPES);
const ADM1 = new Set<number>(ADM1_TYPES);

export const ADM1_DOMINANCE = 2;
export const COUNTRY_DOMINANCE = 3;

export const MIN_CITY_MENTIONS = 2;

// The rival-container shapes (GDELT homonyms: Havana's "Casablanca" resolved to Morocco,
// Hawaii's "Big Island" to New York). Measured on 1,313 live pins, 2026-12-30: the rival-country
// shape fires on 5.6%, the rival-adm1 shape on 7.0%, mixed with real stories. The country shape
// has no "rival >= city" clause: Casablanca x9 against Cuba's 5 would escape it, and a country
// never named at all is the signal there. A suspect is re-placed only when its headline names
// the rival and not the pin: the shapes alone did not beat the pin (round 1), the headline-gated
// repair did, 36 pairs to 6 (round 2, DESIGN.md#placement).
export const RIVAL_MIN_MENTIONS = 2;
export const OWN_ADM1_MAX = 1;

// GDELT writes country demonyms bare ("Americans") but state demonyms with a suffix
// ("Texans, United States"): match the first comma segment, or every US state is missed.
export function isDemonym(name: string, data: RefData): boolean {
  return data.demonyms.has(name.split(",")[0].trim().toLowerCase());
}

// Counted by NAME, not featureId: GDELT emits different feature ids for the same place,
// which would split its count. Ties go to the earliest mention.
function mostMentioned(
  candidates: GdeltLocation[],
  mentions: Map<string, number>
): GdeltLocation | null {
  if (candidates.length === 0) return null;
  return candidates.reduce((winner, candidate) => {
    const a = mentions.get(candidate.name) ?? 0;
    const b = mentions.get(winner.name) ?? 0;
    if (a !== b) return a > b ? candidate : winner;
    return candidate.offset < winner.offset ? candidate : winner;
  });
}

export function regionIdFor(location: GdeltLocation): string {
  if (ADM1.has(location.type)) return location.adm1Code || location.countryCode;
  return location.countryCode;
}

export type PlacementReason =
  | "no-locations"
  | "all-demonyms"
  | "no-usable-level"
  | "weak-city"
  | "city-survives"
  | "rival-country"
  | "rival-adm1"
  | "adm1-dominates"
  | "country-dominates"
  | "adm1-only"
  | "country-only";

export type SuspectShape = "rival-country" | "rival-adm1";

// Support is every surviving mention inside a container (any level), excluding the pinned city
// itself: a container named only through other places in it still counts.
export type Suspect = {
  shape: SuspectShape;
  rival: { code: string; support: number };
  ownSupport: number;
  cityMentions: number;
  // Null when the rival has no qualifying city and no container-level mention to place at.
  repaired: Placement | null;
  // Which of the two placements the headline itself names (headlineNames).
  headline: HeadlineNames;
};

export type HeadlineNames = "rival" | "pin" | "both" | "neither";

function plain(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Every comma segment of a GDELT name ("Havana, Ciudad De La Habana, Cuba"), 3+ characters.
function nameKeys(name: string): string[] {
  return name
    .replace("(General)", "")
    .split(",")
    .map(plain)
    .filter((key) => key.length > 2);
}

// Word-start match, with a trailing "s" dropped so "Malaysia" finds "Malaysian".
function headlineHas(title: string, name: string): boolean {
  const text = ` ${plain(title)} `;
  return nameKeys(name).some(
    (key) => text.includes(` ${key} `) || text.includes(` ${key.replace(/s$/, "")}`)
  );
}

// Round 1's judged pairs, one per distinct headline (DESIGN.md#placement): where the headline
// named the rival and not the pin the repair won 7 of 7; where it named the pin it lost 5 of 5.
export function headlineNames(
  title: string,
  pinned: GdeltLocation,
  repaired: Placement | null
): HeadlineNames {
  const pin = headlineHas(title, pinned.name);
  const rival = !!repaired?.location && headlineHas(title, repaired.location.name);
  if (pin && rival) return "both";
  if (pin) return "pin";
  return rival ? "rival" : "neither";
}

export type LevelCandidate = {
  name: string;
  type: number;
  mentions: number;
  tiedAtTop: number;
  runnerUp: { name: string; mentions: number } | null;
};

export type PlacementTrace = {
  placement: Placement;
  reason: PlacementReason;
  city: LevelCandidate | null;
  adm1: LevelCandidate | null;
  country: LevelCandidate | null;
  winnerMentions: number;
  tieBroken: boolean;
  adm1Ratio: number | null;
  countryRatio: number | null;
  distinctLocations: number;
  totalMentions: number;
  demonymsDropped: number;
  suspect: Suspect | null;
};

function supportBy(
  locations: GdeltLocation[],
  key: (location: GdeltLocation) => string | null
): Map<string, number> {
  const support = new Map<string, number>();
  for (const location of locations) {
    const k = key(location);
    if (k) support.set(k, (support.get(k) ?? 0) + 1);
  }
  return support;
}

function strongestRival(
  support: Map<string, number>,
  own: string,
  eligible: (code: string) => boolean = () => true
): { code: string; support: number } | null {
  let best: { code: string; support: number } | null = null;
  for (const [code, n] of support) {
    if (code === own || !eligible(code)) continue;
    if (!best || n > best.support) best = { code, support: n };
  }
  return best;
}

// Only consulted for a city that survived Rule H: dominated and weak cities never pin.
export function suspectContainer(
  locations: GdeltLocation[],
  city: GdeltLocation,
  mentions: Map<string, number>,
  title = ""
): Suspect | null {
  const others = locations.filter((location) => location.name !== city.name);
  const cityMentions = mentions.get(city.name) ?? 0;

  const byCountry = supportBy(others, (l) => l.countryCode || null);
  const ownCountry = byCountry.get(city.countryCode) ?? 0;
  const rivalCountry = strongestRival(byCountry, city.countryCode);
  if (ownCountry === 0 && rivalCountry && rivalCountry.support >= RIVAL_MIN_MENTIONS) {
    const repaired = repairInto(
      others,
      mentions,
      (l) => l.countryCode === rivalCountry.code,
      (l) => l.type === LOCATION_COUNTRY
    );
    return {
      shape: "rival-country",
      rival: rivalCountry,
      ownSupport: ownCountry,
      cityMentions,
      repaired,
      headline: headlineNames(title, city, repaired),
    };
  }

  const byAdm1 = supportBy(others, (l) =>
    l.type === LOCATION_COUNTRY ? null : l.adm1Code || null
  );
  const ownAdm1 = city.adm1Code ? (byAdm1.get(city.adm1Code) ?? 0) : 0;
  const sameCountry = (code: string) =>
    others.some((l) => l.adm1Code === code && l.countryCode === city.countryCode);
  const rivalAdm1 = strongestRival(byAdm1, city.adm1Code, sameCountry);
  if (
    ownAdm1 <= OWN_ADM1_MAX &&
    rivalAdm1 &&
    rivalAdm1.support >= Math.max(RIVAL_MIN_MENTIONS, cityMentions)
  ) {
    const repaired = repairInto(
      others,
      mentions,
      (l) => l.adm1Code === rivalAdm1.code,
      (l) => ADM1.has(l.type)
    );
    return {
      shape: "rival-adm1",
      rival: rivalAdm1,
      ownSupport: ownAdm1,
      cityMentions,
      repaired,
      headline: headlineNames(title, city, repaired),
    };
  }

  return null;
}

// The rival's strongest city if it would pin on its own; else the rival as a container.
function repairInto(
  others: GdeltLocation[],
  mentions: Map<string, number>,
  inside: (location: GdeltLocation) => boolean,
  isContainer: (location: GdeltLocation) => boolean
): Placement | null {
  const city = mostMentioned(
    others.filter((l) => CITY.has(l.type) && inside(l)),
    mentions
  );
  if (city && (mentions.get(city.name) ?? 0) >= MIN_CITY_MENTIONS) {
    return { kind: "PIN", location: city };
  }
  const container = mostMentioned(
    others.filter((l) => isContainer(l) && inside(l)),
    mentions
  );
  return container
    ? { kind: "CONTAINER", location: container, regionId: regionIdFor(container) }
    : null;
}

function summarize(
  candidates: GdeltLocation[],
  mentions: Map<string, number>
): LevelCandidate | null {
  const winner = mostMentioned(candidates, mentions);
  if (!winner) return null;

  const top = mentions.get(winner.name) ?? 0;
  const seen = new Set<string>();
  let tiedAtTop = 0;
  let runnerUp: { name: string; mentions: number } | null = null;

  for (const candidate of candidates) {
    if (seen.has(candidate.name)) continue;
    seen.add(candidate.name);
    const n = mentions.get(candidate.name) ?? 0;
    if (n === top) tiedAtTop++;
    else if (!runnerUp || n > runnerUp.mentions) runnerUp = { name: candidate.name, mentions: n };
  }

  return { name: winner.name, type: winner.type, mentions: top, tiedAtTop, runnerUp };
}

export function explainPlacement(article: Article, data: RefData): PlacementTrace {
  const locations = article.locations.filter((location) => !isDemonym(location.name, data));
  const demonymsDropped = article.locations.length - locations.length;

  const empty = {
    city: null,
    adm1: null,
    country: null,
    winnerMentions: 0,
    tieBroken: false,
    adm1Ratio: null,
    countryRatio: null,
    distinctLocations: 0,
    totalMentions: 0,
    demonymsDropped,
    suspect: null,
  } as const;

  if (locations.length === 0) {
    return {
      ...empty,
      placement: { kind: "DROP", location: null },
      reason: article.locations.length === 0 ? "no-locations" : "all-demonyms",
    };
  }

  const mentions = new Map<string, number>();
  for (const location of locations) {
    mentions.set(location.name, (mentions.get(location.name) ?? 0) + 1);
  }

  const cityLocs = locations.filter((l) => CITY.has(l.type));
  const adm1Locs = locations.filter((l) => ADM1.has(l.type));
  const countryLocs = locations.filter((l) => l.type === LOCATION_COUNTRY);

  const city = summarize(cityLocs, mentions);
  const adm1 = summarize(adm1Locs, mentions);
  const country = summarize(countryLocs, mentions);

  const context = {
    city,
    adm1,
    country,
    adm1Ratio: city && adm1 ? adm1.mentions / city.mentions : null,
    countryRatio: city && country ? country.mentions / city.mentions : null,
    distinctLocations: mentions.size,
    totalMentions: locations.length,
    demonymsDropped,
    suspect: null,
  };

  const won = (level: LevelCandidate) => ({
    winnerMentions: level.mentions,
    tieBroken: level.tiedAtTop > 1,
  });

  if (city) {
    if (adm1 && adm1.mentions >= ADM1_DOMINANCE * city.mentions) {
      const location = mostMentioned(adm1Locs, mentions)!;
      return {
        ...context,
        ...won(adm1),
        placement: { kind: "CONTAINER", location, regionId: regionIdFor(location) },
        reason: "adm1-dominates",
      };
    }
    if (country && country.mentions >= COUNTRY_DOMINANCE * city.mentions) {
      const location = mostMentioned(countryLocs, mentions)!;
      return {
        ...context,
        ...won(country),
        placement: { kind: "CONTAINER", location, regionId: regionIdFor(location) },
        reason: "country-dominates",
      };
    }
    // Last, so a dominated weak city still becomes a container rather than a drop.
    if (city.mentions < MIN_CITY_MENTIONS) {
      return {
        ...context,
        winnerMentions: 0,
        tieBroken: false,
        placement: { kind: "DROP", location: null },
        reason: "weak-city",
      };
    }
    const pinned = mostMentioned(cityLocs, mentions)!;
    const suspect = suspectContainer(locations, pinned, mentions, article.title);
    if (suspect?.headline === "rival" && suspect.repaired?.location) {
      return {
        ...context,
        winnerMentions: mentions.get(suspect.repaired.location.name) ?? 0,
        tieBroken: false,
        placement: suspect.repaired,
        reason: suspect.shape,
        suspect,
      };
    }
    return {
      ...context,
      ...won(city),
      placement: { kind: "PIN", location: pinned },
      reason: "city-survives",
      suspect,
    };
  }

  if (adm1) {
    const location = mostMentioned(adm1Locs, mentions)!;
    return {
      ...context,
      ...won(adm1),
      placement: { kind: "CONTAINER", location, regionId: regionIdFor(location) },
      reason: "adm1-only",
    };
  }
  if (country) {
    const location = mostMentioned(countryLocs, mentions)!;
    return {
      ...context,
      ...won(country),
      placement: { kind: "CONTAINER", location, regionId: regionIdFor(location) },
      reason: "country-only",
    };
  }

  return {
    ...context,
    winnerMentions: 0,
    tieBroken: false,
    placement: { kind: "DROP", location: null },
    reason: "no-usable-level",
  };
}

export function placeStory(article: Article, data: RefData): Placement {
  return explainPlacement(article, data).placement;
}
