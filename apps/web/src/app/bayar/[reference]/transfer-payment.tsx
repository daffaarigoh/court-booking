"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Countdown } from "@/components/countdown";
import { Failed, Loading, Notice } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/api";
import { rupiah, timeRange } from "@/lib/format";
import type { Payment } from "@/lib/types";

function Copy({ label, value, shown = value }: { label: string; value: string; shown?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard?.writeText(value).then(() => setCopied(true), () => {});
    setTimeout(() => setCopied(false), 1600);
  }
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line py-4">
      <div><dt className="text-muted">{label}</dt><dd className="font-display text-3xl font-bold tabular-nums">{shown}</dd></div>
      <button type="button" className="button-quiet w-28 overflow-hidden" onClick={copy} aria-label={`Salin ${label.toLowerCase()}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={String(copied)} initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: -24, opacity: 0 }}>{copied ? "Tersalin" : "Salin"}</motion.span>
        </AnimatePresence>
      </button>
    </div>
  );
}

export function TransferPayment({ reference }: { reference: string }) {
  const router = useRouter();
  const { data: payment, error, reload } = useApi<Payment>(`/payments/${encodeURIComponent(reference)}`);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");

  if (!payment) return <div className="wrap max-w-xl py-6">{error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat pembayaran" />}</div>;
  const time = timeRange(payment.startsAt, payment.endsAt, payment.timezone);
  const bookingPath = `/pesanan/${payment.bookingId}`;
  const open = payment.status === "pending" && payment.bookingStatus === "held" && !payment.submittedAt;

  async function submit() {
    setWorking(true);
    setProblem("");
    try {
      await api(`/payments/${encodeURIComponent(reference)}/submitted`, "POST");
      router.push(bookingPath);
    } catch (caught) {
      setProblem(messageOf(caught));
      setWorking(false);
      void reload();
    }
  }

  return (
    <div data-sport={payment.sport} className="wrap max-w-xl py-10">
      <h1 className="font-display text-6xl font-extrabold">Transfer</h1>
      <p className="mt-2">{payment.venueName}, {payment.courtName}. {time.day}, {time.hours}.</p>
      {open ? <>
        <div className="on-dark mt-6 rounded-t-xl bg-ink p-5 text-white">
          <p>Selesaikan sebelum waktunya habis</p>
          {payment.holdExpiresAt && <Countdown until={payment.holdExpiresAt} onEnd={reload} />}
        </div>
        <dl className="rounded-b-xl border border-t-0 border-line bg-white px-5 pt-4">
          <div className="pb-4"><dt className="text-muted">Bank</dt><dd className="font-display text-3xl font-bold">{payment.bankName ?? "Belum diisi"}</dd><dd>atas nama {payment.bankHolder ?? "-"}</dd></div>
          {payment.bankAccount && <Copy label="Nomor rekening" value={payment.bankAccount} />}
          <Copy label="Jumlah" value={String(payment.amount)} shown={rupiah(payment.amount)} />
          <Copy label="Berita transfer" value={payment.reference.slice(0, 12)} />
        </dl>
        <div className="mt-5 grid gap-3">
          <button type="button" className="button text-lg" disabled={working || !payment.bankAccount} onClick={submit}>{working ? "Mengirim…" : "Saya sudah transfer"}</button>
          <p className="text-muted">Setelah itu pemilik tempat mencocokkan uangnya, dan jam ini tetap ditahan untukmu.</p>
        </div>
      </> : (
        <p className="panel mt-6 font-semibold">
          {payment.status === "paid" ? "Pembayaran ini sudah lunas." : payment.submittedAt && payment.status === "pending" ? "Transfermu sedang dicek pemilik tempat."
            : "Pembayaran ini sudah ditutup. Buka pesananmu untuk mencoba lagi."}
        </p>
      )}
      <div className="mt-4"><Notice>{problem}</Notice></div>
      <Link href={bookingPath} className="mt-5 inline-block font-semibold text-court underline">Kembali ke pesanan</Link>
    </div>
  );
}
