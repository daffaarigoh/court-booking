import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CourtArt } from "@/components/court-art";
import { hourLabel, weekdays, zoneName } from "@/lib/format";
import { read } from "@/lib/server-api";
import type { Venue } from "@/lib/types";
import { BookingPanel } from "./booking-panel";

const getVenue = cache((slug: string) => read<Venue>(`/venues/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/tempat/[slug]">): Promise<Metadata> {
  const venue = await getVenue((await params).slug);
  return venue ? { title: venue.name, description: venue.description } : {};
}

export default async function VenuePage({ params }: PageProps<"/tempat/[slug]">) {
  const venue = await getVenue((await params).slug);
  if (!venue) notFound();
  const sport = venue.courts[0]?.sport ?? "futsal";

  return (
    <>
      <section data-sport={sport} className="on-dark relative isolate overflow-hidden bg-floor text-white">
        <CourtArt sport={sport} className="absolute inset-0 -z-10 h-full w-full opacity-35" />
        <div className="wrap grid gap-6 py-14 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <h1 className="font-display rise text-7xl leading-[0.9] font-extrabold sm:text-8xl">{venue.name}</h1>
            <p className="mt-1 text-lg">{venue.address}</p>
            <p className="mt-3 max-w-xl">{venue.description}</p>
          </div>
          <details className="w-full rounded-lg bg-white p-4 text-ink md:w-64">
            <summary className="font-semibold">Jam buka ({zoneName(venue.timezone)})</summary>
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1">
              {weekdays.map((name, index) => {
                const open = venue.hours.find(item => item.weekday === index + 1);
                return <div key={name} className="contents"><dt>{name}</dt><dd className="tabular-nums">{open ? `${hourLabel(open.openHour)}–${hourLabel(open.closeHour)}` : "Tutup"}</dd></div>;
              })}
            </dl>
          </details>
        </div>
      </section>
      <BookingPanel venue={venue} />
    </>
  );
}
