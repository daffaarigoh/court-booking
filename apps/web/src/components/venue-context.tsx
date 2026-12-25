"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useApi } from "@/lib/api";
import type { OwnerVenue } from "@/lib/types";
import { Failed, Loading } from "./ui";

const Context = createContext<{ venue: OwnerVenue; reload: () => Promise<void> } | null>(null);
export const useVenue = () => useContext(Context)!;

const pages = [["/pemilik", "Jadwal"], ["/pemilik/transfer", "Transfer masuk"], ["/pemilik/lapangan", "Lapangan & harga"], ["/pemilik/laporan", "Laporan"], ["/pemilik/refund", "Uang kembali"], ["/pemilik/tempat", "Profil tempat"]] as const;

/** Shared frame of the owner pages: the chosen venue and the page menu. */
export function OwnerFrame({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<OwnerVenue[]>("/owner/venues");
  const [venueId, setVenueId] = useState("");
  const pathname = usePathname();

  if (!data) return <div className="wrap py-6">{error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat tempat" />}</div>;
  const venue = data.find(item => item.id === venueId) ?? data[0];
  if (!venue) return <div className="wrap py-16"><p className="panel font-semibold">Belum ada tempat yang terhubung ke akunmu.</p></div>;

  return (
    <Context value={{ venue, reload }}>
      <div className="border-b border-line bg-white">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-4">
          <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 font-medium">Tempat
            <select value={venue.id} onChange={event => setVenueId(event.target.value)} className="field w-auto font-semibold">
              {data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <Link href="/daftarkan-tempat" className="font-semibold text-court underline">Tambah tempat</Link>
          </div>
          <nav aria-label="Kelola tempat" className="-mx-4 flex max-w-[100vw] overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {pages.map(([href, label]) => (
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                className="relative px-3 py-3 font-semibold whitespace-nowrap text-muted hover:text-ink aria-[current]:text-ink">{label}
                {pathname === href && <motion.span layoutId="owner-nav" className="absolute inset-x-0 bottom-0 h-1 bg-court" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}</Link>
            ))}
          </nav>
        </div>
      </div>
      <div className="wrap py-8">{children}</div>
    </Context>
  );
}
