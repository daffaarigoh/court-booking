"use client";

import { useState, type CSSProperties } from "react";
import { Failed, Loading } from "@/components/ui";
import { useVenue } from "@/components/venue-context";
import { useApi } from "@/lib/api";
import { addDays, dayLabel, rupiah, shortRupiah } from "@/lib/format";
import type { Report } from "@/lib/types";

const percent = (value: number) => `${(value * 100).toLocaleString("id-ID", { maximumFractionDigits: 0 })}%`;
const ranges = [7, 14, 30];

export default function ReportPage() {
  const { venue } = useVenue();
  const [length, setLength] = useState(14);
  const from = addDays(venue.today, 1 - length);
  const { data, error, reload } = useApi<Report>(`/owner/report?venueId=${venue.id}&from=${from}&to=${venue.today}`);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">Laporan</h1>
          <p className="text-muted">{dayLabel(from, { day: "numeric", month: "long" })} sampai {dayLabel(venue.today, { day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        <div role="group" aria-label="Rentang waktu" className="flex gap-2">
          {ranges.map(days => (
            <button key={days} type="button" aria-pressed={days === length} onClick={() => setLength(days)}
              className="button-quiet aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white">{days} hari</button>
          ))}
        </div>
      </div>

      {!data && (error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat laporan" />)}
      {data && <>
        <dl className="mt-6 grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          {[["Pendapatan setelah uang kembali", rupiah(data.income)], ["Okupansi", percent(data.occupancy)], ["Pesanan", data.bookings.toLocaleString("id-ID")]].map(([label, value]) => (
            <div key={label} className="panel flex flex-col-reverse justify-end"><dd className="font-display text-4xl font-bold">{value}</dd><dt className="text-muted">{label}</dt></div>
          ))}
        </dl>
        <IncomeChart days={data.days} />
        <section className="panel mt-6">
          <h2 className="font-display text-2xl font-bold">Per lapangan</h2>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-lg text-left">
              <thead className="text-sm text-muted"><tr><th className="py-2 font-medium">Lapangan</th><th className="font-medium">Okupansi</th><th className="text-right font-medium">Jam terisi</th><th className="text-right font-medium">Pendapatan</th></tr></thead>
              <tbody className="tabular-nums">
                {data.courts.map(court => (
                  <tr key={court.id} className="border-t border-line">
                    <th scope="row" className="py-3 pr-3 font-semibold">{court.name}</th>
                    <td><span className="flex items-center gap-2">
                      <span className="h-2 w-24 overflow-hidden rounded bg-court/20" aria-hidden="true"><span className="block h-full rounded bg-court" style={{ width: percent(court.occupancy).replace(",", ".") }} /></span>{percent(court.occupancy)}
                    </span></td>
                    <td className="text-right">{court.bookedHours} dari {court.openHours}</td>
                    <td className="text-right">{rupiah(court.income)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">Okupansi adalah jam terisi dibagi jam buka, tanpa jam yang kamu tutup. Pendapatan dihitung pada hari main.</p>
        </section>
      </>}
    </>
  );
}

function IncomeChart({ days }: { days: Report["days"] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...days.map(day => day.income));
  if (highest <= 0) return <p className="panel mt-6 font-semibold">Belum ada pendapatan di rentang ini.</p>;

  // A round top value, so the axis is easy to read.
  const size = 10 ** Math.floor(Math.log10(highest));
  const top = [1, 2, 4, 5, 10].map(step => step * size).find(value => value >= highest)!;
  const best = days.findIndex(day => day.income === highest);
  const shown = active ?? best;
  const labelEvery = Math.ceil(days.length / 7);

  return (
    <section className="panel mt-6">
      <h2 className="font-display text-2xl font-bold">Pendapatan per hari</h2>
      <p aria-live="polite">{dayLabel(days[shown]!.date)}: <strong>{rupiah(days[shown]!.income)}</strong>{active === null && <span className="text-muted"> (hari terbaik)</span>}</p>
      <div className="mt-4 grid grid-cols-[3.5rem_1fr] gap-x-2" onMouseLeave={() => setActive(null)}>
        <div className="relative h-52 text-right text-sm text-muted tabular-nums" aria-hidden="true">
          {[1, 0.5, 0].map(part => <span key={part} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - part) * 100}%` }}>{part ? shortRupiah(top * part) : 0}</span>)}
        </div>
        <div className="relative h-52 border-b border-muted">
          {[0, 50].map(position => <div key={position} className="absolute inset-x-0 border-t border-line" style={{ top: `${position}%` }} />)}
          <div className="absolute inset-0 flex">
            {days.map((day, index) => (
              <button key={day.date} type="button" aria-label={`${dayLabel(day.date)}, ${rupiah(day.income)}`}
                onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onClick={() => setActive(index)}
                className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                <span key={days.length} className={`grow block w-full max-w-6 rounded-t transition-colors ${active === null || active === index ? "bg-court" : "bg-court/45"}`} style={{ height: `${Math.max(0, day.income) / top * 100}%`, "--i": index } as CSSProperties} />
              </button>
            ))}
          </div>
        </div>
        <span />
        <div className="flex pt-1 text-sm text-muted" aria-hidden="true">
          {days.map((day, index) => <span key={day.date} className="flex min-w-0 flex-1 justify-center overflow-visible whitespace-nowrap">{index % labelEvery === 0 && dayLabel(day.date, { day: "numeric" })}</span>)}
        </div>
      </div>
      <details className="mt-4"><summary className="font-semibold text-court">Lihat sebagai tabel</summary>
        <table className="mt-2 w-full max-w-md text-left tabular-nums"><thead className="sr-only"><tr><th>Hari</th><th>Pendapatan</th></tr></thead>
          <tbody>{days.map(day => <tr key={day.date} className="border-t border-line"><th scope="row" className="py-1 font-normal">{dayLabel(day.date)}</th><td className="text-right">{rupiah(day.income)}</td></tr>)}</tbody></table>
      </details>
    </section>
  );
}
