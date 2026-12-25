"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Notice } from "@/components/ui";
import { useVenue } from "@/components/venue-context";
import { VenueFields } from "@/components/venue-fields";
import { api, messageOf } from "@/lib/api";

export default function VenueProfilePage() {
  const { venue, reload } = useVenue();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setResult(null);
    try {
      await api(`/owner/venues/${venue.id}`, "PUT", values);
      await reload();
      setResult({ ok: true, text: "Tersimpan." });
    } catch (error) {
      setResult({ ok: false, text: messageOf(error) });
    }
  }

  return (
    <>
      <h1 className="font-display text-5xl font-extrabold">Profil tempat</h1>
      <p className="text-muted">Yang dilihat penyewa di <Link href={`/tempat/${venue.slug}`} className="text-court underline">halaman tempatmu</Link>. Rekening hanya terlihat oleh penyewa yang sedang membayar.</p>
      <form key={venue.id} onSubmit={submit} className="panel mt-5 grid max-w-3xl gap-5">
        <VenueFields venue={venue} />
        <div className="flex flex-wrap items-center gap-3">
          <button className="button">Simpan profil</button>
          {result && <Notice tone={result.ok ? "good" : "clay"}>{result.text}</Notice>}
        </div>
      </form>
    </>
  );
}
