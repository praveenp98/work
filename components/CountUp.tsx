"use client";
import { useEffect, useRef, useState } from "react";
import { countFrame } from "@/lib/countup";

/** Animated number that counts up when it first scrolls into view. */
export function CountUp({ value, prefix = "", suffix = "", duration = 1400, decimals = 0 }: { value: number; prefix?: string; suffix?: string; duration?: number; decimals?: number }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const run = () => {
      if (reduce) { setN(value); return; }
      const start = performance.now();
      const a = from.current;
      const tick = (t: number) => {
        const f = countFrame(a, value, start, t, duration); // clamped: never below the start or past the target
        setN(f.value);
        from.current = f.value;
        if (!f.done) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { run(); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref}>{prefix}{n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}
