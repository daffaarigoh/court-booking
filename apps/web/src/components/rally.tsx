"use client";

import { motion, useReducedMotion } from "motion/react";
import type { Sport } from "@/lib/types";
import { CourtLines } from "./court-art";

/** Where the ball lands, in percent from the middle of the court, and how high it flies. */
const rallies: Record<Sport, { points: [x: number, y: number][]; height: number; pace: number }> = {
  futsal: { points: [[-34, 22], [-8, -26], [14, 18], [36, -4], [6, -28], [-20, -6]], height: 46, pace: 0.95 },
  badminton: { points: [[-32, 18], [30, -20], [-16, -22], [22, 24], [-34, -6], [34, 6]], height: 150, pace: 1.15 },
  padel: { points: [[-38, -16], [26, 22], [-22, 20], [38, -18], [-12, -6], [18, -24]], height: 88, pace: 0.9 },
};

/** A court in perspective with a ball in play. The ball and its shadow share one path on the floor. */
export function Rally({ sport, className = "" }: { sport: Sport; className?: string }) {
  const still = useReducedMotion();
  const { points, height, pace } = rallies[sport];
  const path = [...points, points[0]!];
  const x = path.map(point => `${point[0]}%`);
  const y = path.map(point => `${point[1]}%`);
  const loop = { duration: points.length * pace, repeat: Infinity, ease: "linear" as const };
  const flight = { duration: pace / 2, repeat: Infinity, repeatType: "mirror" as const, ease: "easeOut" as const };

  return (
    <div className={`perspective-[1100px] ${className}`} aria-hidden="true">
      <motion.div key={sport} className="relative aspect-[400/220] w-full transform-3d" style={{ rotateX: 52, rotateZ: -14 }}
        initial={still ? false : { rotateX: 74, opacity: 0, scale: 0.9 }} animate={{ rotateX: 52, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 60, damping: 15 }}>
        <svg viewBox="0 0 400 220" className="absolute inset-0 size-full overflow-visible"><CourtLines sport={sport} /></svg>
        {!still && (
          <motion.div className="absolute inset-0 transform-3d" animate={{ x, y }} transition={loop}>
            <motion.span className="absolute top-1/2 left-1/2 -mt-2 -ml-3 h-4 w-6 rounded-[50%] bg-black/45 blur-[2px]"
              animate={{ scale: [1, 0.55], opacity: [1, 0.5] }} transition={flight} />
            <motion.span className="absolute top-1/2 left-1/2 -mt-3 -ml-3 size-6 rounded-full bg-ball shadow-[inset_-5px_-5px_0_#b9cd2c]"
              style={{ rotateX: -52, rotateZ: 14 }} animate={{ z: [12, height] }} transition={flight} />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
