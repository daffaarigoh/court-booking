import type { OwnerVenue } from "@/lib/types";

/** The details every venue has, shared by the registration form and the profile page. */
export function VenueFields({ venue }: { venue?: OwnerVenue }) {
  const label = "grid gap-1 font-medium";
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Nama tempat<input name="name" required minLength={2} maxLength={60} defaultValue={venue?.name} className="field font-normal" /></label>
        <label className={label}>Kota<input name="city" required minLength={2} maxLength={60} defaultValue={venue?.city} className="field font-normal" /></label>
      </div>
      <label className={label}>Alamat lengkap<input name="address" required minLength={5} maxLength={200} autoComplete="street-address" defaultValue={venue?.address} className="field font-normal" /></label>
      <label className={label}>Cerita singkat<textarea name="description" required minLength={10} maxLength={300} rows={3} defaultValue={venue?.description} placeholder="Jenis lantai, parkir, lampu malam" className="field font-normal" /></label>
      <label className={label}>Zona waktu
        <select name="timezone" defaultValue={venue?.timezone} className="field font-normal">
          <option value="Asia/Jakarta">WIB</option><option value="Asia/Makassar">WITA</option><option value="Asia/Jayapura">WIT</option>
        </select>
      </label>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-display text-2xl font-bold">Rekening untuk transfer</legend>
        <label className={label}>Bank<input name="bankName" required minLength={2} maxLength={40} defaultValue={venue?.bankName ?? ""} className="field font-normal" /></label>
        <label className={label}>Nomor rekening<input name="bankAccount" required inputMode="numeric" maxLength={30} defaultValue={venue?.bankAccount ?? ""} className="field font-normal" /></label>
        <label className={label}>Atas nama<input name="bankHolder" required minLength={2} maxLength={80} defaultValue={venue?.bankHolder ?? ""} className="field font-normal" /></label>
      </fieldset>
    </>
  );
}
