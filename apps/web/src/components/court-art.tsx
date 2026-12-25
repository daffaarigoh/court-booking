import type { Sport } from "@/lib/types";

/** Court markings seen from above, drawn to each sport's real layout. The colors follow the nearest data-sport. */
export function CourtArt({ sport, className }: { sport: Sport; className?: string }) {
  return (
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" className={className} data-sport={sport} aria-hidden="true">
      <rect width="400" height="220" fill="var(--color-floor)" />
      <CourtLines sport={sport} />
    </svg>
  );
}

export function CourtLines({ sport }: { sport: Sport }) {
  const line = { pathLength: 1, className: "paint-line" };
  return (
    <g key={sport} fill="none" stroke="#fff" strokeWidth="3">
      {sport === "futsal" && <>
        <rect x="20" y="20" width="360" height="180" fill="var(--color-court)" {...line} />
        <path d="M200 20v180" {...line} />
        <path d="M20 50a54 54 0 0 1 54 54v12a54 54 0 0 1-54 54" {...line} />
        <path d="M380 50a54 54 0 0 0-54 54v12a54 54 0 0 0 54 54" {...line} />
        <circle cx="200" cy="110" r="32" {...line} />
        <path d="M20 95h-9v30h9" {...line} /><path d="M380 95h9v30h-9" {...line} />
      </>}
      {sport === "badminton" && <>
        <rect x="20" y="28" width="360" height="164" fill="var(--color-court)" {...line} />
        {["M20 40h360", "M20 180h360", "M41 28v164", "M359 28v164", "M147 28v164", "M253 28v164", "M20 110h127", "M253 110h127"].map(d => <path key={d} d={d} {...line} />)}
        <path d="M200 16v188" strokeWidth="5" strokeDasharray="6 4" />
      </>}
      {sport === "padel" && <>
        <rect x="20" y="20" width="360" height="180" fill="var(--color-court)" strokeWidth="7" {...line} />
        {["M75 20v180", "M325 20v180", "M75 110h250"].map(d => <path key={d} d={d} {...line} />)}
        <path d="M200 14v192" strokeWidth="5" strokeDasharray="6 4" />
      </>}
    </g>
  );
}
