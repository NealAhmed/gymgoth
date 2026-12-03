import { describe, expect, it } from "vitest";
import { bmr, estimateBurn, fromKg, movingAverage, suggestedKcalTarget, sumMacros, toKg, weekStats, type DaySnapshot } from "@/lib/nutrition";
import { addDays, clockInTz, dateInTz, mondayOf } from "@/lib/dates";

describe("nutrition", () => {
  it("computes Mifflin-St Jeor BMR", () => {
    expect(bmr(80, 180, 30, "male")).toBe(1780);   // 800 + 1125 - 150 + 5
    expect(bmr(60, 165, 30, "female")).toBe(1320); // 600 + 1031.25 - 150 - 161
  });
  it("sets targets by goal", () => {
    expect(suggestedKcalTarget(1780, "maintain")).toBe(2490);
    expect(suggestedKcalTarget(1780, "lose")).toBe(1990);
    expect(suggestedKcalTarget(1780, "gain")).toBe(2790);
  });
  it("converts units round-trip", () => {
    expect(fromKg(toKg(180, "lb"), "lb")).toBeCloseTo(180, 6);
  });
  it("estimates burn and scales with intensity", () => {
    const easy = estimateBurn("run", 30, 1, 80), hard = estimateBurn("run", 30, 5, 80);
    expect(easy).toBeGreaterThan(200);
    expect(hard).toBeGreaterThan(easy);
  });
  it("sums macros and moving averages", () => {
    expect(sumMacros([{ kcal: 100, protein_g: 10, carbs_g: 5, fat_g: 2 }, { kcal: 50, protein_g: 1, carbs_g: 1, fat_g: 1 }]))
      .toEqual({ kcal: 150, protein: 11, carbs: 6, fat: 3 });
    expect(movingAverage([80, 82, 84], 2)).toEqual([80, 81, 83]);
  });
  it("builds week stats", () => {
    const day = (date: string, kcal: number, w: number | null): DaySnapshot =>
      ({ date, kcal, protein: 100, workouts: kcal ? 1 : 0, workoutMinutes: 45, kcalBurned: 300, weightKg: w, locked: true });
    const s = weekStats([day("2026-11-23", 2000, 80), day("2026-11-24", 2400, null), day("2026-11-25", 0, 79.4)], 2100);
    expect(s.avgKcal).toBe(2200);
    expect(s.daysLogged).toBe(2);
    expect(s.daysWithinTarget).toBe(1);
    expect(s.weightChange).toBe(-0.6);
  });
});

describe("dates", () => {
  it("finds the Monday of a week", () => {
    expect(mondayOf("2026-12-03")).toBe("2026-11-30"); // Thursday → Monday
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // Sunday
  });
  it("adds days across month ends", () => expect(addDays("2026-11-30", 2)).toBe("2026-12-02"));
  it("respects timezones", () => {
    const at = new Date("2026-12-01T03:00:00Z"); // Tue 03:00 UTC = Mon 22:00 in New York
    expect(dateInTz("America/New_York", at)).toBe("2026-11-30");
    expect(clockInTz("America/New_York", at)).toEqual({ hour: 22, weekday: 1 });
  });
});

import { cmToFtIn, ftInToCm, fromKm, toKm } from "@/lib/units";
describe("units", () => {
  it("converts height both ways", () => {
    expect(cmToFtIn(178)).toEqual({ ft: 5, in: 10 });
    expect(ftInToCm(5, 10)).toBe(177.8);
  });
  it("converts distance both ways", () => {
    expect(Math.round(fromKm(10, "lb") * 100) / 100).toBe(6.21);
    expect(toKm(5, "kg")).toBe(5);
  });
});
