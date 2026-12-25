import Link from "next/link";
import type { CSSProperties } from "react";
import { CourtArt } from "@/components/court-art";
import { Rally } from "@/components/rally";
import { rupiah, sportNames } from "@/lib/format";
import { read } from "@/lib/server-api";
import type { Sport, VenueSummary } from "@/lib/types";

const isSport = (value: unknown): value is Sport => typeof value === "string" && Object.hasOwn(sportNames, value);

export default async function Home({ searchParams }: PageProps<"/">) {
  const { olahraga, cari } = await searchParams;
  const sport = isSport(olahraga) ? olahraga : undefined;
  const text = typeof cari === "string" ? cari.slice(0, 80) : "";
  const query = new URLSearchParams({ ...(sport && { sport }), ...(text && { q: text }) });
  const venues = await read<VenueSummary[]>(`/venues?${query}`) ?? [];
  const filterLink = (value?: Sport) => `/?${new URLSearchParams({ ...(value && { olahraga: value }), ...(text && { cari: text }) })}`;

  return (
    <>
      <section data-sport={sport ?? "futsal"} className="on-dark relative isolate overflow-hidden bg-floor text-white">
        <div className="wrap grid items-center pt-12 pb-10 lg:min-h-[34rem] lg:grid-cols-[1.1fr_1fr] lg:pt-0 lg:pb-0">
          <div className="relative z-10 lg:py-16">
            <h1 className="rise max-w-2xl font-display text-6xl leading-[0.88] font-extrabold sm:text-8xl">Lihat jam kosong, langsung main.</h1>
            <p className="rise mt-5 max-w-md text-lg" style={{ "--i": 2 } as CSSProperties}>Pilih lapangan dan jamnya. Tempatmu ditahan 10 menit selama kamu membayar.</p>
            <form action="/" role="search" className="rise mt-8 flex max-w-xl flex-col gap-3 sm:flex-row" style={{ "--i": 4 } as CSSProperties}>
              {sport && <input type="hidden" name="olahraga" value={sport} />}
              <label htmlFor="cari" className="sr-only">Cari nama tempat atau kota</label>
              <input id="cari" name="cari" type="search" defaultValue={text} maxLength={80} placeholder="Nama tempat atau kota" className="field flex-1" />
              <button className="button-ball">Cari tempat</button>
            </form>
          </div>
          <Rally sport={sport ?? "futsal"} className="-mx-4 mt-4 sm:mx-auto sm:w-3/4 lg:-mr-40 lg:mt-0 lg:-ml-10 lg:w-auto" />
        </div>
      </section>

      <section className="wrap pt-8" aria-labelledby="daftar">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="daftar" className="font-display text-3xl font-bold">{text ? `Hasil untuk “${text}”` : "Pilih tempat"}</h2>
          <nav aria-label="Olahraga" className="flex flex-wrap gap-2">
            {[undefined, ...Object.keys(sportNames) as Sport[]].map(value => (
              <Link key={value ?? "semua"} href={filterLink(value)} aria-current={value === sport ? "true" : undefined}
                className="button-quiet aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white">
                {value ? sportNames[value] : "Semua"}
              </Link>
            ))}
          </nav>
        </div>

        {venues.length === 0 && !sport && !text ? (
          <div className="panel mt-6 grid gap-6 p-8 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="font-display text-3xl font-bold">Belum ada lapangan yang terdaftar.</p>
              <p className="mt-1 text-muted">Punya lapangan? Daftarkan nama, jam buka, dan harganya. Setelah itu langsung bisa dipesan.</p>
            </div>
            <Link href="/daftarkan-tempat" className="button">Daftarkan tempat pertama</Link>
          </div>
        ) : venues.length === 0 ? (
          <div className="panel mt-6">
            <p className="font-semibold">Belum ada tempat yang cocok.</p>
            <p className="mt-1 text-muted">Coba kota lain, atau hapus pilihan olahraganya.</p>
            <Link href="/" className="button-quiet mt-4">Tampilkan semua</Link>
          </div>
        ) : (
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {venues.map((venue, index) => (
              <li key={venue.slug} data-sport={sport ?? venue.mainSport} style={{ "--i": index } as CSSProperties}
                className="rise group relative overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_var(--color-line)] transition-[box-shadow,translate] duration-300 focus-within:shadow-[0_0_0_3px_var(--color-court)] hover:-translate-y-1.5 hover:shadow-[0_0_0_3px_var(--color-court)]">
                <CourtArt sport={sport ?? venue.mainSport} className="h-44 w-full transition-transform duration-500 group-hover:scale-105" />
                <div className="p-5">
                  <h3 className="font-display text-3xl font-bold">
                    <Link href={`/tempat/${venue.slug}`} className="after:absolute after:inset-0">{venue.name}</Link>
                  </h3>
                  <p className="text-muted">{venue.city}</p>
                  <p className="mt-3">{venue.description}</p>
                  <p className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3">
                    <span className="text-sm text-muted">{venue.courtCount} lapangan {venue.sports.map(item => sportNames[item].toLowerCase()).join(", ")}</span>
                    <span className="font-semibold">mulai {rupiah(venue.priceFrom)}/jam</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
