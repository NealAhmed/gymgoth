import { describe, expect, it } from "vitest";
import { fixSpeedAsDistance } from "@/lib/workout-text";
import type { WorkoutParse } from "@/lib/ai/schemas";

const walk = (over: Partial<WorkoutParse["workouts"][number]> = {}): WorkoutParse => ({
  workouts: [{ type: "walk", name: "walk", duration_min: 10, intensity: 2, distance_km: 4.83, notes: null, sets: [], ...over }],
});

describe("fixSpeedAsDistance", () => {
  it("turns a speed misread as miles into speed × time", () => {
    const r = fixSpeedAsDistance("walked 10 min at 3mph", walk());
    expect(r.workouts[0].distance_km).toBeCloseTo(0.8, 2);
    expect(r.workouts[0].notes).toBe("3mph");
  });

  it("handles km/h", () => {
    const r = fixSpeedAsDistance("30 min walk 6 km/h", walk({ duration_min: 30, distance_km: 6 }));
    expect(r.workouts[0].distance_km).toBe(3);
  });

  it("leaves it alone when a distance is given too", () => {
    const parsed = walk({ distance_km: 3.22 });
    expect(fixSpeedAsDistance("2 miles at 3 mph in 40 min", parsed)).toBe(parsed);
  });

  it("leaves it alone without a speed", () => {
    const parsed = walk();
    expect(fixSpeedAsDistance("walked 3 mi", parsed)).toBe(parsed);
  });

  it("keeps an existing note that already mentions the speed", () => {
    const r = fixSpeedAsDistance("10 min 3 mph 5% incline", walk({ notes: "5% incline, 3 mph" }));
    expect(r.workouts[0].notes).toBe("5% incline, 3 mph");
  });
});
