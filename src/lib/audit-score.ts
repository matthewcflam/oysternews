export type Judgement = { id: string; verdict: string; reason: string };

export type ScoredRecord = { id: string; kind: "PIN" | "CONTAINER" };

export type LevelResult = {
  judgeable: number;
  correct: number;
  point: number;
  interval: [number, number];
  unjudgeable: number;
};

// Wilson, not the normal approximation: at small n the latter gives bounds above 100%.
export function wilson(correct: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 0];
  const p = correct / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z / d) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [100 * (centre - half), 100 * (centre + half)];
}

// An unrecognized verdict counts as UNJUDGEABLE, never discarded: a typo in a sheet must
// not shrink the denominator toward a better number.
export function scoreLevel(
  kind: "PIN" | "CONTAINER",
  drawn: ScoredRecord[],
  judged: Judgement[]
): LevelResult {
  const byId = new Map(drawn.map((r) => [r.id, r]));
  const rows = judged.filter((j) => byId.get(j.id)?.kind === kind);
  const judgeable = rows.filter((r) => r.verdict === "CORRECT" || r.verdict === "WRONG");
  const correct = judgeable.filter((r) => r.verdict === "CORRECT").length;

  return {
    judgeable: judgeable.length,
    correct,
    point: judgeable.length ? (100 * correct) / judgeable.length : 0,
    interval: wilson(correct, judgeable.length),
    unjudgeable: rows.length - judgeable.length,
  };
}

function logChoose(n: number, k: number): number {
  let sum = 0;
  for (let i = 1; i <= k; i++) sum += Math.log(n - k + i) - Math.log(i);
  return sum;
}

// Exact two-sided McNemar on the discordant pairs: b = only the new rule right, c = only
// the old one. Binomial(b + c, 1/2), doubled and capped at 1.
export function mcnemarExact(b: number, c: number): number {
  const n = b + c;
  if (n === 0) return 1;
  let tail = 0;
  for (let k = 0; k <= Math.min(b, c); k++) tail += Math.exp(logChoose(n, k) - n * Math.LN2);
  return Math.min(1, 2 * tail);
}

// Two-sided Fisher exact on [[a, b], [c, d]]: the sum of every table with the same margins
// that is no more likely than the observed one.
export function fisherExact(a: number, b: number, c: number, d: number): number {
  const row1 = a + b;
  const col1 = a + c;
  const n = a + b + c + d;
  const logP = (x: number) =>
    logChoose(col1, x) + logChoose(n - col1, row1 - x) - logChoose(n, row1);
  const observed = logP(a);
  let p = 0;
  for (let x = Math.max(0, row1 + col1 - n); x <= Math.min(row1, col1); x++) {
    const lp = logP(x);
    if (lp <= observed + 1e-9) p += Math.exp(lp);
  }
  return Math.min(1, p);
}

export type Agreement = { both: number; agree: number; rate: number; kappa: number };

// Over the rows both judges found judgeable: CORRECT/WRONG only, so a "Can't tell" on either
// side is neither agreement nor disagreement.
export function agreement(a: Judgement[], b: Judgement[]): Agreement {
  const judgeable = (v: string) => v === "CORRECT" || v === "WRONG";
  const other = new Map(b.map((j) => [j.id, j.verdict]));
  const pairs: [string, string][] = [];
  for (const j of a) {
    const v = other.get(j.id);
    if (v && judgeable(j.verdict) && judgeable(v)) pairs.push([j.verdict, v]);
  }
  const both = pairs.length;
  if (both === 0) return { both, agree: 0, rate: 0, kappa: 0 };
  const agree = pairs.filter(([x, y]) => x === y).length;
  const po = agree / both;
  const pa = pairs.filter(([x]) => x === "CORRECT").length / both;
  const pb = pairs.filter(([, y]) => y === "CORRECT").length / both;
  const pe = pa * pb + (1 - pa) * (1 - pb);
  return { both, agree, rate: 100 * po, kappa: pe === 1 ? 1 : (po - pe) / (1 - pe) };
}
