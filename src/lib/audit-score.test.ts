import { describe, expect, it } from "vitest";
import { agreement, fisherExact, mcnemarExact, wilson } from "./audit-score";

const j = (id: string, verdict: string) => ({ id, verdict, reason: "" });

describe("wilson", () => {
  it("stays inside 0-100 at small n", () => {
    const [lo, hi] = wilson(3, 3);
    expect(lo).toBeGreaterThan(0);
    expect(hi).toBeLessThanOrEqual(100);
  });
});

describe("mcnemarExact", () => {
  it("is 1 with no discordant pairs, and symmetric in b and c", () => {
    expect(mcnemarExact(0, 0)).toBe(1);
    expect(mcnemarExact(9, 2)).toBeCloseTo(mcnemarExact(2, 9), 12);
  });

  it("matches the exact binomial tail", () => {
    // 2 * P(X <= 2), X ~ Bin(11, 1/2) = 2 * 67/2048
    expect(mcnemarExact(9, 2)).toBeCloseTo(134 / 2048, 12);
    expect(mcnemarExact(6, 0)).toBeCloseTo(2 / 64, 12);
    expect(mcnemarExact(5, 0)).toBeGreaterThan(0.05);
  });
});

describe("fisherExact", () => {
  it("reproduces the weak-city split in DESIGN.md (4/11 vs 28/36, p=0.023)", () => {
    expect(fisherExact(4, 7, 28, 8)).toBeCloseTo(0.023, 3);
  });

  it("is 1 for identical rows", () => {
    expect(fisherExact(5, 5, 5, 5)).toBeCloseTo(1, 9);
  });
});

describe("agreement", () => {
  it("counts only rows both judges found judgeable", () => {
    const a = [j("1", "CORRECT"), j("2", "WRONG"), j("3", "UNJUDGEABLE"), j("4", "CORRECT")];
    const b = [j("1", "CORRECT"), j("2", "CORRECT"), j("3", "CORRECT"), j("5", "WRONG")];
    const result = agreement(a, b);
    expect(result.both).toBe(2);
    expect(result.agree).toBe(1);
    expect(result.rate).toBe(50);
  });

  it("gives kappa 1 for perfect agreement on mixed verdicts, 0 at chance", () => {
    const a = [j("1", "CORRECT"), j("2", "WRONG")];
    expect(agreement(a, a).kappa).toBe(1);
    const x = [j("1", "CORRECT"), j("2", "CORRECT"), j("3", "WRONG"), j("4", "WRONG")];
    const y = [j("1", "CORRECT"), j("2", "WRONG"), j("3", "CORRECT"), j("4", "WRONG")];
    expect(agreement(x, y).kappa).toBeCloseTo(0, 12);
  });
});
