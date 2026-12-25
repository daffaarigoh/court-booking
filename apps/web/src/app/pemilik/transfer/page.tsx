"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Failed, Loading, Notice } from "@/components/ui";
import { api, messageOf, useApi } from "@/lib/api";
import { rupiah, timeRange } from "@/lib/format";
import type { Transfer } from "@/lib/types";

export default function TransfersPage() {
  const { data, error, reload } = useApi<Transfer[]>("/owner/transfers", 15_000);
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState("");

  async function answer(id: string, received: boolean) {
    setWorking(id);
    setProblem("");
    try {
      const { outcome } = await api<{ outcome: string }>(`/owner/transfers/${id}`, "POST", { received });
      if (outcome === "refund_late") setProblem("Jam itu sudah diambil orang lain. Uangnya masuk daftar Uang kembali.");
    } catch (caught) {
      setProblem(messageOf(caught));
    }
    await reload();
    setWorking("");
  }

  return (
    <>
      <h1 className="font-display text-5xl font-extrabold">Transfer masuk</h1>
      <p className="text-muted">Cocokkan dengan mutasi rekeningmu. Jamnya ditahan sampai 12 jam selama kamu mengecek.</p>
      <div className="mt-4"><Notice>{problem}</Notice></div>
      {!data && (error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat transfer" />)}
      {data?.length === 0 && <p className="panel mt-4 font-semibold">Semua transfer sudah dicek.</p>}
      <ul className="mt-4 grid gap-3">
        <AnimatePresence initial={false}>
          {data?.map(transfer => {
            const time = timeRange(transfer.startsAt, transfer.endsAt, transfer.timezone);
            return (
              <motion.li key={transfer.id} layout exit={{ x: "40%", opacity: 0 }} data-sport={transfer.sport}
                className="panel grid gap-4 md:grid-cols-[14rem_1fr_auto] md:items-center">
                <p className="font-display text-4xl font-extrabold text-court">{rupiah(transfer.amount)}</p>
                <div>
                  <p className="font-semibold">{transfer.renter} <a className="font-normal text-court underline" href={`mailto:${transfer.renterEmail}`}>{transfer.renterEmail}</a></p>
                  <p>{transfer.venueName}, {transfer.courtName}. {time.day}, {time.hours}</p>
                  <p className="text-sm text-muted">Berita transfer {transfer.reference.slice(0, 12)}, ke {transfer.bankName} {transfer.bankAccount}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="button" disabled={working === transfer.id} onClick={() => answer(transfer.id, true)}>Uang diterima</button>
                  <button type="button" className="button-quiet" disabled={working === transfer.id} onClick={() => answer(transfer.id, false)}>Belum ada</button>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </>
  );
}
