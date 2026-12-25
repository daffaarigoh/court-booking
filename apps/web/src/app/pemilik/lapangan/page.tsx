"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "@/components/ui";
import { useVenue } from "@/components/venue-context";
import { api, messageOf } from "@/lib/api";
import { hourLabel, rupiah, sportNames, weekdays } from "@/lib/format";
import type { OwnerCourt, PriceRule } from "@/lib/types";

const allHours = Array.from({ length: 25 }, (_, hour) => hour);

/** Runs a save, reloads the venue, and reports the result next to the form. */
function useSave() {
  const { reload } = useVenue();
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(action: () => Promise<unknown>) {
    setWorking(true);
    setResult(null);
    try {
      await action();
      await reload();
      setResult({ ok: true, text: "Tersimpan." });
      return true;
    } catch (error) {
      setResult({ ok: false, text: messageOf(error) });
      return false;
    } finally {
      setWorking(false);
    }
  }
  const message = result && <Notice tone={result.ok ? "good" : "clay"}>{result.text}</Notice>;
  return { save, working, message };
}

function HourSelect({ label, value, from, to, onChange }: { label: string; value: number; from: number; to: number; onChange: (hour: number) => void }) {
  return (
    <label className="grid gap-1 text-sm font-medium">{label}
      <select value={value} onChange={event => onChange(Number(event.target.value))} className="field font-normal">
        {allHours.slice(from, to + 1).map(hour => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
      </select>
    </label>
  );
}

export default function CourtsPage() {
  const { venue } = useVenue();
  return (
    <div key={venue.id} className="grid gap-10">
      <section>
        <h1 className="font-display text-4xl font-bold">Lapangan &amp; harga</h1>
        <p className="text-muted">Harga baru hanya berlaku untuk pesanan berikutnya.</p>
        <div className="mt-5 grid gap-5">
          {venue.courts.map(court => <CourtCard key={court.id} court={court} />)}
          <NewCourt />
        </div>
      </section>
      <OpeningHours />
    </div>
  );
}

function CourtCard({ court }: { court: OwnerCourt }) {
  const { save, working, message } = useSave();
  const [rules, setRules] = useState<PriceRule[]>(court.rules.map(({ label, weekdays: days, startHour, endHour, price }) => ({ label, weekdays: days, startHour, endHour, price })));
  const change = (index: number, part: Partial<PriceRule>) => setRules(rules.map((rule, i) => (i === index ? { ...rule, ...part } : rule)));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void save(async () => {
      await api(`/owner/courts/${court.id}/price-rules`, "PUT", { rules });
      await api(`/owner/courts/${court.id}`, "PATCH", { name: form.get("name"), basePrice: Number(form.get("price")), active: form.get("active") === "on" });
    });
  }

  return (
    <form onSubmit={submit} className="panel" aria-label={court.name}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-bold">{court.name}</h2>
        <span className="text-muted">{sportNames[court.sport]}, {rupiah(court.basePrice)}/jam</span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <label className="grid gap-1 text-sm font-medium">Nama<input name="name" required minLength={2} maxLength={60} defaultValue={court.name} className="field font-normal" /></label>
        <label className="grid gap-1 text-sm font-medium">Harga dasar per jam (Rp)<input name="price" type="number" required min={1000} step={1000} defaultValue={court.basePrice} className="field font-normal" /></label>
        <label className="flex min-h-11 items-center gap-2 font-medium"><input name="active" type="checkbox" defaultChecked={court.active} className="size-5 accent-court" />Bisa dipesan</label>
      </div>

      <h3 className="mt-6 font-semibold">Harga khusus</h3>
      <p className="text-sm text-muted">Kalau dua harga berlaku di jam yang sama, yang dipakai adalah yang tertinggi.</p>
      {rules.map((rule, index) => (
        <fieldset key={index} className="mt-3 rounded-lg bg-paper p-4">
          <legend className="sr-only">Harga khusus {index + 1}</legend>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_7rem_7rem_10rem_auto] md:items-end">
            <label className="col-span-2 grid gap-1 text-sm font-medium md:col-span-1">Nama<input required minLength={2} maxLength={40} value={rule.label} onChange={event => change(index, { label: event.target.value })} className="field font-normal" /></label>
            <HourSelect label="Dari" from={0} to={23} value={rule.startHour} onChange={startHour => change(index, { startHour })} />
            <HourSelect label="Sampai" from={1} to={24} value={rule.endHour} onChange={endHour => change(index, { endHour })} />
            <label className="grid gap-1 text-sm font-medium">Harga per jam (Rp)<input type="number" required min={1000} step={1000} value={rule.price || ""} onChange={event => change(index, { price: Number(event.target.value) })} className="field font-normal" /></label>
            <button type="button" className="button-quiet self-end" onClick={() => setRules(rules.filter((_, i) => i !== index))}>Hapus</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Hari">
            {weekdays.map((name, i) => {
              const day = i + 1;
              const on = rule.weekdays.includes(day);
              return (
                <button key={name} type="button" aria-pressed={on} onClick={() => change(index, { weekdays: on ? rule.weekdays.filter(value => value !== day) : [...rule.weekdays, day].sort() })}
                  className="min-h-10 rounded-lg border border-muted/50 bg-white px-3 text-sm font-medium aria-pressed:border-court aria-pressed:bg-court aria-pressed:text-white">{name}</button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="button" disabled={working}>Simpan {court.name}</button>
        <button type="button" className="button-quiet" onClick={() => setRules([...rules, { label: "Jam sibuk", weekdays: [1, 2, 3, 4, 5], startHour: 17, endHour: 21, price: court.basePrice }])}>Tambah harga khusus</button>
        {message}
      </div>
    </form>
  );
}

function NewCourt() {
  const { venue } = useVenue();
  const { save, working, message } = useSave();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const saved = await save(() => api("/owner/courts", "POST", {
      venueId: venue.id, name: form.get("name"), sport: form.get("sport"), basePrice: Number(form.get("price")),
    }));
    if (saved) element.reset();
  }

  return (
    <form onSubmit={submit} className="rounded-xl border-2 border-dashed border-muted/40 p-5" aria-label="Tambah lapangan">
      <h2 className="font-display text-2xl font-bold">Tambah lapangan</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_10rem_12rem_auto] sm:items-end">
        <label className="grid gap-1 text-sm font-medium">Nama<input name="name" required minLength={2} maxLength={60} className="field font-normal" /></label>
        <label className="grid gap-1 text-sm font-medium">Olahraga<select name="sport" className="field font-normal">{Object.entries(sportNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-medium">Harga per jam (Rp)<input name="price" type="number" required min={1000} step={1000} className="field font-normal" /></label>
        <button className="button" disabled={working}>Tambah</button>
      </div>
      <div className="mt-3">{message}</div>
    </form>
  );
}

function OpeningHours() {
  const { venue } = useVenue();
  const { save, working, message } = useSave();
  const [hours, setHours] = useState(venue.hours);
  const change = (weekday: number, part: { openHour?: number; closeHour?: number }) =>
    setHours(hours.map(item => (item.weekday === weekday ? { ...item, ...part } : item)));

  return (
    <section>
      <h2 className="font-display text-3xl font-bold">Jam buka</h2>
      <p className="text-muted">Pesanan yang sudah ada tetap berlaku walaupun jam buka diubah.</p>
      <div className="panel mt-4 grid gap-3">
        {weekdays.map((name, index) => {
          const weekday = index + 1;
          const open = hours.find(item => item.weekday === weekday);
          return (
            <div key={name} className="grid min-h-16 grid-cols-[7rem_1fr_1fr] items-end gap-3 sm:max-w-lg">
              <label className="flex min-h-11 items-center gap-2 font-medium">
                <input type="checkbox" checked={Boolean(open)} className="size-5 accent-court"
                  onChange={() => setHours(open ? hours.filter(item => item !== open) : [...hours, { weekday, openHour: 8, closeHour: 22 }])} />{name}
              </label>
              {open ? <>
                <HourSelect label="Buka" from={0} to={23} value={open.openHour} onChange={openHour => change(weekday, { openHour })} />
                <HourSelect label="Tutup" from={1} to={24} value={open.closeHour} onChange={closeHour => change(weekday, { closeHour })} />
              </> : <span className="col-span-2 flex min-h-11 items-center text-muted">Tutup seharian</span>}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="button" disabled={working} onClick={() => save(() => api(`/owner/venues/${venue.id}/opening-hours`, "PUT", { hours }))}>Simpan jam buka</button>
          {message}
        </div>
      </div>
    </section>
  );
}
