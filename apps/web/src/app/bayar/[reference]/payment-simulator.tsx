"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Failed, Loading, Notice } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/api";
import { rupiah, timeRange } from "@/lib/format";
import type { Payment } from "@/lib/types";

export function PaymentSimulator({ reference }: { reference: string }) {
  const router = useRouter();
  const { data: payment, error, reload } = useApi<Payment>(`/payments/${encodeURIComponent(reference)}`);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");

  if (!payment) return <div className="wrap max-w-lg py-6">{error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat pembayaran" />}</div>;
  const time = timeRange(payment.startsAt, payment.endsAt, payment.timezone);
  const bookingPath = `/pesanan/${payment.bookingId}`;

  async function finish(status: "paid" | "failed") {
    setWorking(true);
    setProblem("");
    try {
      await api(`/simulator/payments/${encodeURIComponent(reference)}`, "POST", { status });
      router.push(bookingPath);
    } catch (caught) {
      setProblem(messageOf(caught));
      setWorking(false);
    }
  }

  return (
    <div className="wrap max-w-lg py-10">
      <p className="rounded-lg bg-ball px-4 py-3 font-semibold">Simulasi. Tidak ada uang sungguhan yang berpindah.</p>
      <h1 className="mt-6 font-display text-4xl font-bold">Pembayaran</h1>
      <div className="panel mt-4">
        <p className="font-display text-5xl font-bold">{rupiah(payment.amount)}</p>
        <p className="mt-2">{payment.venueName}, {payment.courtName}</p>
        <p className="text-muted">{time.day}, {time.hours}</p>
        <p className="mt-3 text-sm break-all text-muted">Nomor pembayaran {payment.reference}</p>
      </div>
      {payment.status === "pending" ? (
        <div className="mt-5 grid gap-3">
          <button type="button" className="button" disabled={working} onClick={() => finish("paid")}>{working ? "Mengirim hasil…" : "Bayar sekarang"}</button>
          <button type="button" className="button-quiet" disabled={working} onClick={() => finish("failed")}>Buat pembayaran gagal</button>
          <Notice>{problem}</Notice>
        </div>
      ) : (
        <p className="mt-5 font-semibold">{payment.status === "paid" ? "Pembayaran ini sudah lunas." : "Pembayaran ini gagal. Kamu bisa mencoba lagi dari halaman pesanan."}</p>
      )}
      <Link href={bookingPath} className="mt-5 inline-block font-semibold text-court underline">Kembali ke pesanan</Link>
    </div>
  );
}
