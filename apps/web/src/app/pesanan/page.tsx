"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { CourtArt } from "@/components/court-art";
import { RequireUser } from "@/components/require-user";
import { Failed, Loading, StatusTag } from "@/components/ui";
import { useApi } from "@/lib/api";
import { rupiah, timeRange } from "@/lib/format";
import type { Booking } from "@/lib/types";

function List() {
  const { data, error, reload } = useApi<Booking[]>("/bookings", 30_000);
  if (!data) return error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat pesanan" />;
  if (data.length === 0) {
    return (
      <div className="panel mt-6">
        <p className="font-semibold">Kamu belum punya pesanan.</p>
        <Link href="/" className="button mt-4">Cari lapangan</Link>
      </div>
    );
  }
  return (
    <ul className="mt-6 grid gap-3">
      {data.map((booking, index) => {
        const time = timeRange(booking.startsAt, booking.endsAt, booking.timezone);
        return (
          <li key={booking.id} data-sport={booking.sport} style={{ "--i": index } as CSSProperties}
            className="rise group panel relative grid grid-cols-[6rem_1fr] items-center gap-4 transition-transform hover:-translate-y-1 sm:grid-cols-[8rem_1fr_auto]">
            <CourtArt sport={booking.sport} className="aspect-[400/220] w-full rounded-lg" />
            <div>
              <h2 className="font-display text-2xl font-bold">
                <Link href={`/pesanan/${booking.id}`} className="after:absolute after:inset-0">{booking.venueName}, {booking.courtName}</Link>
              </h2>
              <p>{time.day}, {time.hours}</p>
            </div>
            <div className="col-span-full flex items-center justify-between gap-4 sm:col-span-1 sm:flex-col sm:items-end sm:gap-1">
              <StatusTag status={booking.status} submitted={booking.transferSubmitted} />
              <span className="font-semibold">{rupiah(booking.totalPrice)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function BookingsPage() {
  return (
    <RequireUser>
      <div className="wrap max-w-3xl py-10">
        <title>Pesananku — Court Booking</title>
        <h1 className="font-display text-6xl font-extrabold">Pesananku</h1>
        <List />
      </div>
    </RequireUser>
  );
}
