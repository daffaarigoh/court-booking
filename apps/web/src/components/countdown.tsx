"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

/** Time left on a hold, as a scoreboard. Calls onEnd once when it reaches zero. */
export function Countdown({ until, onEnd }: { until: string; onEnd: () => void }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        onEnd();
      }
    };
    const timer = setInterval(tick, 1000);
    const first = setTimeout(tick);
    return () => { clearInterval(timer); clearTimeout(first); };
  }, [until, onEnd]);

  const label = left === null ? "–:––" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <span role="timer" aria-label={label} className="mt-2 flex gap-1 font-display text-5xl font-extrabold tabular-nums">
      {[...label].map((character, index) => (character === ":" ? <span key="colon" aria-hidden="true">:</span> : (
        <span key={label.length - index} aria-hidden="true" className="relative inline-flex h-16 w-11 items-center justify-center overflow-hidden rounded-md bg-black text-ball">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span key={character} initial={{ y: "-100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 260, damping: 26 }}>{character}</motion.span>
          </AnimatePresence>
        </span>
      )))}
    </span>
  );
}
