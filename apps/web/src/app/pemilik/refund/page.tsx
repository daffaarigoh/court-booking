"use client";

import { useState } from "react";
import { Failed, Loading, Notice } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Refund } from "@/lib/types";

const reasons: Record<Refund["reason"], string> = {
  renter_cancelled: "Dibatalkan penyewa",
  owner_cancelled: "Dibatalkan pemilik",
  late_payment: "Pembayaran datang terlambat",
  duplicate_payment: "Dibayar dua kali",
};

export default function RefundsPage() {
  const { data, error, reload } = useApi<Refund[]>("/owner/refunds", 30_000);
  const [problem, setProblem] = useState("");

  async function complete(id: string) {
    setProblem("");
    try {
      await api(`/owner/refunds/${id}/complete`, "POST");
    } catch (caught) {
      setProblem(messageOf(caught));
    }
    void reload();
  }

  return (
    <>
      <h1 className="font-display text-4xl font-bold">Uang kembali</h1>
      <p className="text-muted">Dari semua tempatmu. Tandai selesai setelah uangnya kamu kirim ke penyewa.</p>
      <div className="mt-4"><Notice>{problem}</Notice></div>
      {!data && (error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat uang kembali" />)}
      {data?.length === 0 && <p className="panel mt-4 font-semibold">Tidak ada uang yang perlu dikembalikan.</p>}
      <ul className="mt-4 grid gap-3">
        {data?.map(refund => (
          <li key={refund.id} className="panel flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold">{refund.renter}, {rupiah(refund.amount)}</p>
              <p><a className="text-court underline" href={`mailto:${refund.renterEmail}`}>{refund.renterEmail}</a></p>
              <p className="text-muted">{reasons[refund.reason]}. {refund.venueName}, {refund.courtName}</p>
            </div>
            {refund.status === "pending"
              ? <button type="button" className="button" onClick={() => complete(refund.id)}>Tandai selesai</button>
              : <span className="rounded bg-line px-2 py-1 text-sm font-semibold">Selesai</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
