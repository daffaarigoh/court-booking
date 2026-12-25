"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { CourtArt } from "@/components/court-art";
import { Failed, Loading, Notice } from "@/components/ui";
import { api, ApiError, messageOf, useApi } from "@/lib/api";
import { addDays, dayLabel, hourLabel, rupiah, shortRupiah, sportNames, zoneName } from "@/lib/format";
import type { Availability, Booking, Slot, Venue } from "@/lib/types";

const MAX_HOURS = 3;
type Selection = { courtId: string; start: number; hours: number };

const taken: Record<Exclude<Slot["state"], "free">, string> = {
  held: "Sedang dipesan", booked: "Terisi", closed: "Ditutup", past: "Lewat",
};

/** Grows or shrinks the selection by one neighbouring hour, or starts a new one. */
function choose(current: Selection | null, courtId: string, hour: number): Selection | null {
  if (current?.courtId !== courtId) return { courtId, start: hour, hours: 1 };
  const { start, hours } = current;
  const end = start + hours;
  if (hours < MAX_HOURS && hour === end) return { ...current, hours: hours + 1 };
  if (hours < MAX_HOURS && hour === start - 1) return { ...current, start: hour, hours: hours + 1 };
  if (hour === start) return hours === 1 ? null : { ...current, start: start + 1, hours: hours - 1 };
  if (hour === end - 1) return { ...current, hours: hours - 1 };
  return { courtId, start: hour, hours: 1 };
}

export function BookingPanel({ venue }: { venue: Venue }) {
  const router = useRouter();
  const [date, setDate] = useState(venue.today);
  const [picked, setPicked] = useState<Selection | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const { data, error, reload } = useApi<Availability>(`/venues/${venue.slug}/availability?date=${date}`, 20_000);

  const days: string[] = [];
  for (let day = venue.today; day <= venue.lastDay; day = addDays(day, 1)) days.push(day);

  const inPicked = (courtId: string, hour: number) =>
    picked?.courtId === courtId && hour >= picked.start && hour < picked.start + picked.hours;
  const pickedSlots = picked ? (data?.[picked.courtId] ?? []).filter(slot => inPicked(picked.courtId, slot.hour)) : [];
  const total = pickedSlots.reduce((sum, slot) => sum + slot.price, 0);
  const lost = pickedSlots.some(slot => slot.state !== "free");
  const court = venue.courts.find(item => item.id === picked?.courtId);

  async function book() {
    if (!picked) return;
    setSending(true);
    setProblem("");
    try {
      const booking = await api<Booking>("/bookings", "POST", { courtId: picked.courtId, date, startHour: picked.start, hours: picked.hours });
      router.push(`/pesanan/${booking.id}`);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.push(`/masuk?lanjut=${encodeURIComponent(`/tempat/${venue.slug}`)}`);
        return;
      }
      setProblem(messageOf(caught));
      setSending(false);
      void reload();
    }
  }

  return (
    <section className="wrap pt-8 pb-40" aria-labelledby="jadwal">
      <h2 id="jadwal" className="font-display text-4xl font-extrabold">Pilih jam main</h2>
      <p className="text-muted">Bisa 1 sampai {MAX_HOURS} jam berurutan. Semua jam dalam {zoneName(venue.timezone)}.</p>

      <fieldset className="mt-5">
        <legend className="sr-only">Tanggal</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
          {days.map(day => (
            <label key={day} className="relative flex min-w-16 shrink-0 flex-col items-center rounded-lg border border-line bg-white px-3 py-2 has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-court">
              <input type="radio" name="tanggal" className="sr-only" checked={day === date}
                onChange={() => { setDate(day); setPicked(null); setProblem(""); }} />
              <span className="text-sm">{day === venue.today ? "Hari ini" : dayLabel(day, { weekday: "short" })}</span>
              <span className="font-display text-2xl leading-tight font-bold">{dayLabel(day, { day: "numeric" })}</span>
              <span className="text-sm">{dayLabel(day, { month: "short" })}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {!data && (error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat jadwal" />)}
      {data && venue.courts.map(item => {
        const slots = data[item.id] ?? [];
        return (
          <div key={item.id} data-sport={item.sport} className="mt-10 grid gap-x-6 gap-y-3 lg:grid-cols-[13rem_1fr]">
            <div className="flex items-center gap-4 lg:block">
              <CourtArt sport={item.sport} className="aspect-[400/220] w-28 shrink-0 rounded-lg lg:w-full" />
              <h3 className="font-display text-3xl leading-tight font-bold lg:mt-3">{item.name} <span className="block font-sans text-base font-medium text-muted">{sportNames[item.sport]}</span></h3>
            </div>
            {slots.length === 0 && <p className="mt-2 text-muted">Tempat ini tutup pada {dayLabel(date)}.</p>}
            <div key={date} className="grid content-start grid-cols-3 gap-2 perspective-[900px] sm:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
              {slots.map((slot, index) => {
                const free = slot.state === "free";
                const status = slot.state === "free" ? rupiah(slot.price) : taken[slot.state];
                return (
                  <button key={slot.hour} type="button" style={{ "--i": index } as CSSProperties} disabled={!free} aria-pressed={inPicked(item.id, slot.hour)}
                    aria-label={`${item.name}, ${hourLabel(slot.hour)} sampai ${hourLabel(slot.hour + 1)}, ${status}${slot.label ? `, ${slot.label}` : ""}`}
                    onClick={() => { setPicked(choose(picked, item.id, slot.hour)); setProblem(""); }}
                    className="serve min-h-16 rounded-lg border-2 border-court/40 bg-white px-2 py-2 text-left transition-[background-color,border-color,scale] duration-200 hover:border-court active:scale-95 disabled:scale-100 disabled:border-transparent disabled:bg-line/60 disabled:text-muted aria-pressed:border-court aria-pressed:bg-court aria-pressed:text-white">
                    <span className="block font-display text-xl leading-tight font-bold tabular-nums">{hourLabel(slot.hour)}</span>
                    <span className="block text-sm">{free ? <>{shortRupiah(slot.price)}{slot.label && <span aria-hidden="true"> ▲</span>}</> : status}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {data && <p className="mt-6 text-sm text-muted">▲ Harga jam sibuk atau akhir pekan. Batal 24 jam sebelumnya: uang kembali 100%. Batal 6–24 jam sebelumnya: 50%.</p>}

      <AnimatePresence>{picked && court && data && (
        <motion.div className="on-dark fixed inset-x-0 bottom-0 z-10 bg-ink text-white" role="region" aria-label="Ringkasan pesanan"
          initial={{ y: "110%" }} animate={{ y: 0 }} exit={{ y: "110%" }} transition={{ type: "spring", stiffness: 320, damping: 32 }}>
          <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
            <div aria-live="polite">
              <p className="font-display text-2xl font-bold">{court.name}, {hourLabel(picked.start)}–{hourLabel(picked.start + picked.hours)}</p>
              <p className="text-sm">{dayLabel(date)} · <motion.strong key={total} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="inline-block text-ball">{rupiah(total)}</motion.strong></p>
            </div>
            <button type="button" className="button-ball" onClick={book} disabled={sending || lost}>{sending ? "Menahan jam…" : "Pesan jam ini"}</button>
            {(problem || lost) && <div className="w-full"><Notice>{problem || "Jam ini baru saja diambil orang lain. Pilih jam lain, ya."}</Notice></div>}
          </div>
        </motion.div>
      )}</AnimatePresence>
    </section>
  );
}
