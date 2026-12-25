"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Rally } from "@/components/rally";
import { Notice } from "@/components/ui";
import { useUser } from "@/components/user";
import { VenueFields } from "@/components/venue-fields";
import { api, messageOf } from "@/lib/api";
import { hourLabel, sportNames } from "@/lib/format";
import type { Sport } from "@/lib/types";

const hours = Array.from({ length: 25 }, (_, hour) => hour);

export function NewVenue() {
  const router = useRouter();
  const { refresh } = useUser();
  const [sport, setSport] = useState<Sport>("futsal");
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setProblem("");
    try {
      await api("/owner/venues", "POST", {
        ...values, openHour: Number(values.openHour), closeHour: Number(values.closeHour), basePrice: Number(values.basePrice),
      });
      await refresh();
      router.push("/pemilik");
    } catch (error) {
      setProblem(messageOf(error));
      setSending(false);
    }
  }

  return (
    <div data-sport={sport}>
      <section className="on-dark overflow-hidden bg-floor text-white">
        <div className="wrap grid items-center md:h-72 md:grid-cols-2">
          <h1 className="py-10 font-display text-6xl leading-[0.9] font-extrabold sm:text-7xl">Daftarkan tempatmu.</h1>
          <Rally sport={sport} className="max-md:hidden" />
        </div>
      </section>
      <form onSubmit={submit} className="wrap max-w-3xl py-10">
        <div className="panel grid gap-6">
          <VenueFields />
          <fieldset className="grid gap-4">
            <legend className="mb-3 font-display text-2xl font-bold">Lapangan pertama</legend>
            <div role="radiogroup" aria-label="Olahraga" className="grid grid-cols-3 gap-2">
              {(Object.keys(sportNames) as Sport[]).map(value => (
                <label key={value} data-sport={value} className="flex min-h-14 items-center justify-center rounded-lg border-2 border-line font-semibold transition-colors has-checked:border-court has-checked:bg-court has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-court">
                  <input type="radio" name="sport" value={value} checked={sport === value} onChange={() => setSport(value)} className="sr-only" />{sportNames[value]}
                </label>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 font-medium">Nama lapangan<input name="courtName" required minLength={2} maxLength={60} placeholder="Futsal A" className="field font-normal" /></label>
              <label className="grid gap-1 font-medium">Harga per jam (Rp)<input name="basePrice" type="number" required min={1000} step={1000} className="field font-normal" /></label>
              <label className="grid gap-1 font-medium">Buka setiap hari<select name="openHour" defaultValue={8} className="field font-normal">{hours.slice(0, 24).map(hour => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}</select></label>
              <label className="grid gap-1 font-medium">Tutup<select name="closeHour" defaultValue={22} className="field font-normal">{hours.slice(1).map(hour => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}</select></label>
            </div>
          </fieldset>
          <p className="text-muted">Lapangan lain, harga jam sibuk, dan jam buka per hari bisa kamu atur setelah ini.</p>
          <Notice>{problem}</Notice>
          <button className="button text-lg" disabled={sending}>{sending ? "Menyimpan…" : "Daftarkan tempat"}</button>
        </div>
      </form>
    </div>
  );
}
