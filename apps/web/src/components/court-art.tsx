import type { Sport } from "@/lib/types";

const surfaces: Record<Sport, [floor: string, court: string]> = {
  futsal: ["#1e46b4", "#2f66e0"],
  badminton: ["#0d5b52", "#14796c"],
  padel: ["#a8431f", "#c9582d"],
};

/** Court markings seen from above, drawn to each sport's real layout. */
export function CourtArt({ sport, className }: { sport: Sport; className?: string }) {
  const [floor, court] = surfaces[sport];
  return (
    <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <rect width="400" height="220" fill={floor} />
      <g fill="none" stroke="#fff" strokeWidth="3">
        {sport === "futsal" && <>
          <rect x="20" y="20" width="360" height="180" fill={court} />
          <path d="M200 20v180M20 50a54 54 0 0 1 54 54v12a54 54 0 0 1-54 54M380 50a54 54 0 0 0-54 54v12a54 54 0 0 0 54 54" />
          <circle cx="200" cy="110" r="32" />
          <path d="M20 95h-9v30h9M380 95h9v30h-9" />
        </>}
        {sport === "badminton" && <>
          <rect x="20" y="28" width="360" height="164" fill={court} />
          <path d="M20 40h360M20 180h360M41 28v164M359 28v164M147 28v164M253 28v164M20 110h127M253 110h127" />
          <path d="M200 16v188" strokeWidth="5" strokeDasharray="6 4" />
        </>}
        {sport === "padel" && <>
          <rect x="20" y="20" width="360" height="180" fill={court} strokeWidth="7" />
          <path d="M75 20v180M325 20v180M75 110h250" />
          <path d="M200 14v192" strokeWidth="5" strokeDasharray="6 4" />
        </>}
      </g>
    </svg>
  );
}
