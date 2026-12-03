import { describe, expect, it } from "vitest";
import { countFrame } from "./countup";

describe("count-up frames (homepage counters, Dec 3 item 11)", () => {
  it("never goes negative when the frame timestamp is before the start", () => {
    // The old code: k = (t - start) / ms with t < start → negative ease → "$-206".
    const f = countFrame(0, 1284, 1000, 980, 1200);
    expect(f.value).toBe(0);
    expect(f.done).toBe(false);
  });
  it("ends exactly on the target and never overshoots", () => {
    expect(countFrame(0, 1284, 0, 5000, 1200)).toEqual({ value: 1284, done: true });
    for (let t = -100; t <= 1400; t += 50) {
      const v = countFrame(0, 1284, 0, t, 1200).value;
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1284);
    }
  });
  it("counts down too, staying inside the range", () => {
    for (let t = -50; t <= 1300; t += 50) {
      const v = countFrame(500, 200, 0, t, 1200).value;
      expect(v).toBeGreaterThanOrEqual(200);
      expect(v).toBeLessThanOrEqual(500);
    }
    expect(countFrame(500, 200, 0, 1200, 1200).value).toBe(200);
  });
  it("zero duration jumps to the end", () => {
    expect(countFrame(0, 99, 0, 0, 0)).toEqual({ value: 99, done: true });
  });
});
