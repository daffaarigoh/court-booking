"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Countdown } from "@/components/countdown";
import { Dialog, Failed, Loading, Notice, StatusTag } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/api";
import { hourLabel, rupiah, timeRange } from "@/lib/format";
import type { Booking } from "@/lib/types";

export function BookingDetail({ id }: { id: string }) {
  const router = useRouter();
  const { data: booking, error, reload } = useApi<Booking>(`/bookings/${encodeURIComponent(id)}`, 5000);
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");

  if (!booking) return <div className="wrap max-w-2xl py-6">{error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat pesanan" />}</div>;

  const time = timeRange(booking.startsAt, booking.endsAt, booking.timezone);
  const upcoming = (booking.refundPercent ?? 0) > 0 || new Date(booking.startsAt) > new Date();
  const refund = Math.floor(booking.totalPrice * (booking.refundPercent ?? 0) / 100);

  async function pay() {
    setWorking(true);
    setProblem("");
    try {
      router.push((await api<{ url: string }>(`/bookings/${id}/payments`, "POST")).url);
    } catch (caught) {
      setProblem(messageOf(caught));
      setWorking(false);
      void reload();
    }
  }

  async function cancel() {
    setWorking(true);
    setProblem("");
    try {
      await api(`/bookings/${id}/cancel`, "POST");
    } catch (caught) {
      setProblem(messageOf(caught));
    }
    setAsking(false);
    setWorking(false);
    void reload();
  }

  return (
    <div data-sport={booking.sport} className="wrap max-w-2xl py-10">
      <Link href="/pesanan" className="font-semibold text-court underline">Semua pesanan</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-5xl leading-none font-extrabold">{booking.venueName}</h1>
        <StatusTag status={booking.status} submitted={booking.transferSubmitted} />
      </div>

      {booking.status === "held" && booking.transferSubmitted && (
        <div className="mt-5 rounded-xl bg-ball p-5">
          <p className="font-display text-2xl font-bold">Transfermu sedang dicek.</p>
          <p>Pemilik tempat akan mencocokkan uangnya. Jam ini tetap ditahan untukmu, dan halaman ini berubah sendiri setelah dikonfirmasi.</p>
        </div>
      )}
      {booking.status === "confirmed" && upcoming && (
        <div className="on-dark mt-5 flex items-center gap-5 overflow-hidden rounded-xl bg-court p-5 text-white">
          <motion.span aria-hidden="true" className="size-12 shrink-0 rounded-full bg-ball shadow-[inset_-9px_-9px_0_#b9cd2c]"
            initial={{ y: -140 }} animate={{ y: [-140, 0, -46, 0, -12, 0] }} transition={{ duration: 1.3, times: [0, 0.35, 0.55, 0.75, 0.88, 1], ease: ["easeIn", "easeOut", "easeIn", "easeOut", "easeIn"] }} />
          <div><p className="font-display text-3xl font-extrabold">Siap main!</p><p>Tunjukkan halaman ini saat kamu datang.</p></div>
        </div>
      )}
      {booking.status === "held" && !booking.transferSubmitted && booking.holdExpiresAt && (
        <div className="on-dark mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-ink p-5 text-white">
          <div><p>Jam ini ditahan untukmu selama</p><Countdown until={booking.holdExpiresAt} onEnd={reload} /></div>
          <button type="button" className="button-ball" onClick={pay} disabled={working}>Bayar {rupiah(booking.totalPrice)}</button>
        </div>
      )}
      {booking.status === "expired" && (
        <div className="panel mt-5">
          <p className="font-semibold">Waktu bayarnya habis, jadi jam ini dilepas lagi.</p>
          <Link href={`/tempat/${booking.venueSlug}`} className="button mt-4">Pilih jam lagi</Link>
        </div>
      )}
      <div className="mt-4"><Notice>{problem}</Notice></div>

      <dl className="panel mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Lapangan</dt><dd className="font-medium">{booking.courtName}</dd>
        <dt className="text-muted">Waktu</dt><dd className="font-medium">{time.day}<br />{time.hours}</dd>
        <dt className="text-muted">Alamat</dt><dd>{booking.address}</dd>
        <dt className="text-muted">Biaya</dt>
        <dd>
          <ul>
            {booking.priceLines.map(line => (
              <li key={line.hour} className="flex justify-between gap-4 tabular-nums">
                <span>{hourLabel(line.hour)}{line.label && <span className="text-muted"> {line.label}</span>}</span><span>{rupiah(line.price)}</span>
              </li>
            ))}
            <li className="mt-1 flex justify-between gap-4 border-t border-line pt-1 font-semibold tabular-nums"><span>Total</span><span>{rupiah(booking.totalPrice)}</span></li>
          </ul>
        </dd>
        {booking.refundAmount !== null && <>
          <dt className="text-muted">Uang kembali</dt>
          <dd className="font-medium">{rupiah(booking.refundAmount)}, {booking.refundPending ? "sedang diproses pemilik tempat" : "sudah dikirim"}</dd>
        </>}
      </dl>

      {(booking.status === "held" || booking.status === "confirmed") && upcoming && (
        <button type="button" className="button-quiet mt-4" onClick={() => setAsking(true)}>Batalkan pesanan</button>
      )}
      {asking && (
        <Dialog title="Batalkan pesanan ini?" onClose={() => setAsking(false)}>
          <p>
            {booking.status === "held" ? "Pesanan ini belum lunas, jadi tidak ada biaya." + (booking.transferSubmitted ? " Kalau uangnya sudah terkirim, pemilik akan mengembalikannya." : "")
              : refund > 0 ? `Kamu akan menerima kembali ${rupiah(refund)} (${booking.refundPercent}%).`
              : "Main kurang dari 6 jam lagi, jadi uangmu tidak bisa kembali."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="button bg-clay-dark" onClick={cancel} disabled={working}>Ya, batalkan</button>
            <button type="button" className="button-quiet" onClick={() => setAsking(false)}>Tidak jadi</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
