/**
 * One frame of a count-up animation (homepage "Rocco has saved you", price bars, dashboard ROI).
 * Dec 3 fix: requestAnimationFrame's timestamp can be a few ms EARLIER than the performance.now() taken at start, so
 * progress went below 0 and the ease-out curve overshot into negatives ("$-206"). Progress is clamped to [0, 1] and
 * the value never leaves the range between from and to, whichever way it counts.
 */
export function countFrame(from: number, to: number, start: number, now: number, ms: number): { value: number; done: boolean } {
  const k = ms > 0 ? Math.min(1, Math.max(0, (now - start) / ms)) : 1;
  const eased = 1 - Math.pow(1 - k, 3);
  const raw = from + (to - from) * eased;
  const lo = Math.min(from, to), hi = Math.max(from, to);
  return { value: Math.min(hi, Math.max(lo, raw)), done: k >= 1 };
}
