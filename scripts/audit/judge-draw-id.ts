// Ids carry a hash of the drawn URLs: two draws with one seed over different bundles would
// otherwise share ids, and score-audit.ts would silently score a sheet against the wrong sample.

import { createHash } from "node:crypto";
import { normalizeTitle } from "../../worker/group.ts";

export function drawFingerprint(urls: string[]): string {
  return createHash("sha256").update(urls.join("\n")).digest("hex").slice(0, 6);
}

// Legacy `<seed36>-<index>` ids can't be verified. They are reported, not rejected, so
// judged-c29ce-90.jsonl stays re-scorable.
export function fingerprintOf(recordId: string): string | null {
  const parts = recordId.split("-");
  return parts.length >= 3 ? parts[parts.length - 2] : null;
}

/**
 * One record per normalised headline, keeping the first in the given (already shuffled) order,
 * and none whose headline was in an earlier draw. Syndication puts one story under many URLs:
 * round 1's paired draw counted "Life goes on in Havana" five times (DESIGN.md#placement).
 */
export function distinctHeadlines<T extends { title: string }>(
  records: T[],
  priorTitles: Set<string> = new Set()
): T[] {
  const seen = new Set(priorTitles);
  return records.filter((record) => {
    const key = normalizeTitle(record.title);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Normalised headlines that occur more than once among the given records. */
export function duplicateHeadlines(records: { title: string }[]): string[] {
  const counts = new Map<string, number>();
  for (const { title } of records) {
    const key = normalizeTitle(title);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].filter(([, n]) => n > 1).map(([key]) => key);
}
