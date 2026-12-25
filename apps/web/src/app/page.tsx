import Link from "next/link";
import { CourtArt } from "@/components/court-art";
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
      <section className="on-dark relative isolate overflow-hidden bg-court text-white">
        <CourtArt sport="futsal" className="absolute inset-0 -z-20 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-court/85 md:bg-transparent md:bg-linear-to-r md:from-court md:from-45% md:to-transparent md:to-75%" />
        <div className="wrap py-14 sm:py-20">
          <h1 className="max-w-2xl font-display text-5xl leading-[0.95] font-bold sm:text-7xl">Lihat jam kosong, langsung main.</h1>
          <p className="mt-4 max-w-md text-lg">Pilih lapangan dan jamnya. Tempatmu ditahan 10 menit selama kamu membayar.</p>
          <form action="/" role="search" className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
            {sport && <input type="hidden" name="olahraga" value={sport} />}
            <label htmlFor="cari" className="sr-only">Cari nama tempat atau kota</label>
            <input id="cari" name="cari" type="search" defaultValue={text} maxLength={80} placeholder="Nama tempat atau kota" className="field flex-1" />
            <button className="button-ball">Cari tempat</button>
          </form>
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

        {venues.length === 0 ? (
          <div className="panel mt-6">
            <p className="font-semibold">Belum ada tempat yang cocok.</p>
            <p className="mt-1 text-muted">Coba kota lain, atau hapus pilihan olahraganya.</p>
            <Link href="/" className="button-quiet mt-4">Tampilkan semua</Link>
          </div>
        ) : (
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {venues.map(venue => (
              <li key={venue.slug} className="group relative overflow-hidden rounded-xl border border-line bg-white focus-within:border-court hover:border-court">
                <CourtArt sport={sport ?? venue.mainSport} className="h-40 w-full" />
                <div className="p-5">
                  <h3 className="font-display text-2xl font-bold">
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
