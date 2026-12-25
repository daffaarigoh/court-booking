"use client";

import { useState, type FormEvent } from "react";
import { Dialog, Failed, Loading, Notice, StatusTag } from "@/components/ui";
import { useVenue } from "@/components/venue-context";
import { api, messageOf, useApi } from "@/lib/api";
import { addDays, dayLabel, hourLabel, rupiah, zoneName } from "@/lib/format";
import type { ScheduleCourt, ScheduleItem } from "@/lib/types";

const styles = {
  confirmed: "bg-court text-white hover:bg-court-dark",
  held: "bg-ball text-ink hover:bg-ball/80",
  closure: "bg-line text-ink hover:bg-muted/30",
};
const describe = (item: ScheduleItem) => (item.kind === "closure" ? `Tutup: ${item.note}` : item.renter ?? "Penyewa");

export default function SchedulePage() {
  const { venue } = useVenue();
  return <Schedule key={venue.id} />;
}

function Schedule() {
  const { venue } = useVenue();
  const [date, setDate] = useState(venue.today);
  const [opened, setOpened] = useState<{ court: ScheduleCourt; item: ScheduleItem } | null>(null);
  const [closing, setClosing] = useState<{ courtId: string; hour: number } | null>(null);
  const { data, error, reload } = useApi<ScheduleCourt[]>(`/owner/schedule?venueId=${venue.id}&date=${date}`, 15_000);

  const hours = [...new Set(data?.flatMap(court => [
    ...court.slots.map(slot => slot.hour),
    ...court.reservations.flatMap(item => Array.from({ length: item.endHour - item.startHour }, (_, i) => item.startHour + i)),
  ]))].sort((a, b) => a - b);
  const done = () => { setOpened(null); setClosing(null); void reload(); };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">{dayLabel(date)}</h1>
          <p className="text-muted">Semua jam dalam {zoneName(venue.timezone)}. Jadwal diperbarui sendiri.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="button-quiet" aria-label="Hari sebelumnya" onClick={() => setDate(addDays(date, -1))}>←</button>
          <label><span className="sr-only">Tanggal</span>
            <input type="date" className="field" value={date} onChange={event => { if (event.target.value) setDate(event.target.value); }} />
          </label>
          <button type="button" className="button-quiet" aria-label="Hari berikutnya" onClick={() => setDate(addDays(date, 1))}>→</button>
        </div>
      </div>

      {!data && (error ? <Failed message={error.message} onRetry={reload} /> : <Loading label="Memuat jadwal" />)}
      {data?.length === 0 && <p className="panel mt-6 font-semibold">Belum ada lapangan. Tambahkan di menu Lapangan &amp; harga.</p>}
      {data && data.length > 0 && hours.length === 0 && <p className="panel mt-6 font-semibold">Tempat ini tutup di hari ini.</p>}
      {data && hours.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full table-fixed border-collapse" style={{ minWidth: `${4 + data.length * 8}rem` }}>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="sticky left-0 z-10 w-16 bg-white p-2 text-left">Jam</th>
                {data.map(court => <th key={court.id} scope="col" className="p-2 text-left font-display text-xl">{court.name}{!court.active && <span className="font-sans text-sm font-normal text-muted"> nonaktif</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {hours.map(hour => (
                <tr key={hour} className="h-14 border-b border-line last:border-0">
                  <th scope="row" className="sticky left-0 z-10 bg-white p-2 text-left align-top font-medium tabular-nums">{hourLabel(hour)}</th>
                  {data.map(court => {
                    const item = court.reservations.find(entry => hour >= entry.startHour && hour < entry.endHour);
                    if (item && hour > Math.max(item.startHour, hours[0]!)) return null;
                    if (item) {
                      return (
                        <td key={court.id} rowSpan={item.endHour - hour} className="h-px p-1 align-top">
                          <button type="button" onClick={() => setOpened({ court, item })}
                            className={`rise block h-full min-h-12 w-full rounded-lg px-3 py-2 text-left transition-transform hover:scale-[1.02] ${styles[item.kind === "closure" ? "closure" : item.status === "held" ? "held" : "confirmed"]}`}>
                            <span className="block truncate font-semibold">{describe(item)}</span>
                            <span className="block text-sm">{hourLabel(item.startHour)}–{hourLabel(item.endHour)}{item.status === "held" && " belum bayar"}</span>
                          </button>
                        </td>
                      );
                    }
                    const open = court.slots.some(slot => slot.hour === hour && slot.state === "free");
                    return (
                      <td key={court.id} className="h-px p-1 align-top">
                        {open && (
                          <button type="button" aria-label={`Tutup ${court.name} jam ${hourLabel(hour)}`} onClick={() => setClosing({ courtId: court.id, hour })}
                            className="block h-full min-h-12 w-full rounded-lg px-3 text-left text-sm text-muted hover:bg-paper">Kosong</button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-sm text-muted">Klik jam kosong untuk menutupnya. Klik pesanan untuk melihat rinciannya.</p>

      {opened && <Details {...opened} onClose={() => setOpened(null)} onDone={done} />}
      {closing && data && <CloseHours courts={data} date={date} hours={hours} {...closing} onClose={() => setClosing(null)} onDone={done} />}
    </>
  );
}

function Details({ court, item, onClose, onDone }: { court: ScheduleCourt; item: ScheduleItem; onClose: () => void; onDone: () => void }) {
  const [problem, setProblem] = useState("");
  const [sure, setSure] = useState(false);
  const [working, setWorking] = useState(false);
  const closure = item.kind === "closure";
  const over = new Date(item.endsAt) <= new Date();

  async function cancel() {
    if (!closure && !sure) return setSure(true);
    setWorking(true);
    try {
      await api(`/owner/reservations/${item.id}/cancel`, "POST");
      onDone();
    } catch (error) {
      setProblem(messageOf(error));
      setWorking(false);
    }
  }

  return (
    <Dialog title={describe(item)} onClose={onClose}>
      <p>{court.name}, {hourLabel(item.startHour)}–{hourLabel(item.endHour)}</p>
      {item.renterEmail && <p><a className="text-court underline" href={`mailto:${item.renterEmail}`}>{item.renterEmail}</a></p>}
      {!closure && <p className="mt-2 flex items-center gap-3"><StatusTag status={item.status} /> {rupiah(item.totalPrice)}</p>}
      {sure && <p className="mt-4 font-semibold">{item.status === "held" ? "Pesanan ini belum dibayar." : `${rupiah(item.totalPrice)} harus dikembalikan penuh ke penyewa.`} Lanjut?</p>}
      <div className="mt-4"><Notice>{problem}</Notice></div>
      {!over && <button type="button" className={`mt-4 ${closure ? "button" : "button bg-clay-dark"}`} disabled={working} onClick={cancel}>{closure ? "Buka lagi jam ini" : sure ? "Ya, batalkan" : "Batalkan pesanan"}</button>}
    </Dialog>
  );
}

function CloseHours({ courts, date, hours, courtId, hour, onClose, onDone }: {
  courts: ScheduleCourt[]; date: string; hours: number[]; courtId: string; hour: number; onClose: () => void; onDone: () => void;
}) {
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setWorking(true);
    setProblem("");
    try {
      await api("/owner/closures", "POST", {
        courtId: form.get("court"), date, note: form.get("note"), startHour: Number(form.get("start")), endHour: Number(form.get("end")),
      });
      onDone();
    } catch (error) {
      setProblem(messageOf(error));
      setWorking(false);
    }
  }

  return (
    <Dialog title="Tutup jam" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <p>{dayLabel(date)}</p>
        <label className="grid gap-1 font-medium">Lapangan
          <select name="court" defaultValue={courtId} className="field font-normal">{courts.map(court => <option key={court.id} value={court.id}>{court.name}</option>)}</select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 font-medium">Dari
            <select name="start" defaultValue={hour} className="field font-normal">{hours.map(value => <option key={value} value={value}>{hourLabel(value)}</option>)}</select>
          </label>
          <label className="grid gap-1 font-medium">Sampai
            <select name="end" defaultValue={hour + 1} className="field font-normal">{hours.map(value => <option key={value} value={value + 1}>{hourLabel(value + 1)}</option>)}</select>
          </label>
        </div>
        <label className="grid gap-1 font-medium">Alasan
          <input name="note" required minLength={2} maxLength={100} placeholder="Misalnya: ganti lampu" className="field font-normal" />
        </label>
        <Notice>{problem}</Notice>
        <button className="button" disabled={working}>Tutup jam ini</button>
      </form>
    </Dialog>
  );
}
