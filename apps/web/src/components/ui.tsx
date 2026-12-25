"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { BookingStatus } from "@/lib/types";

export function Loading({ label = "Memuat" }: { label?: string }) {
  return (
    <div role="status" className="grid gap-3 py-6">
      <span className="sr-only">{label}…</span>
      {[0, 1, 2].map(row => <div key={row} className="h-20 rounded-lg bg-line motion-safe:animate-pulse" />)}
    </div>
  );
}

export function Failed({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="my-6 rounded-lg border-2 border-clay bg-white p-5">
      <p className="font-semibold">{message}</p>
      {onRetry && <button type="button" className="button-quiet mt-3" onClick={onRetry}>Coba lagi</button>}
    </div>
  );
}

export function Notice({ children, tone = "clay" }: { children: ReactNode; tone?: "clay" | "good" }) {
  if (!children) return null;
  return <p role={tone === "clay" ? "alert" : "status"} className={`rounded-lg px-4 py-3 font-medium ${tone === "clay" ? "bg-clay-soft text-clay-dark" : "bg-ball text-ink"}`}>{children}</p>;
}

const statuses: Record<BookingStatus, [label: string, style: string]> = {
  held: ["Menunggu pembayaran", "bg-ball text-ink"],
  confirmed: ["Terkonfirmasi", "bg-court text-white"],
  cancelled: ["Dibatalkan", "bg-line text-ink"],
  expired: ["Kedaluwarsa", "bg-line text-ink"],
};

export function StatusTag({ status, submitted }: { status: BookingStatus; submitted?: boolean }) {
  const [name, style] = statuses[status];
  const label = status === "held" && submitted ? "Transfer sedang dicek" : name;
  return <span className={`inline-block rounded px-2 py-1 text-sm font-semibold ${style}`}>{label}</span>;
}

/** A native dialog: it keeps keyboard focus inside and closes with Escape. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-ink backdrop:bg-ink/60">
      <div className="p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="button-quiet -mt-1 px-3">Tutup</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
