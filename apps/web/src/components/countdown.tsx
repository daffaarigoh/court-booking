"use client";

import { useEffect, useState } from "react";

/** Time left on a hold. Calls onEnd once when it reaches zero. */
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
  return (
    <span role="timer" className="font-display text-4xl font-bold tabular-nums">
      {left === null ? "–:––" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
    </span>
  );
}
