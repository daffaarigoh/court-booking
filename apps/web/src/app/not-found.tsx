import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap py-20">
      <h1 className="font-display text-5xl font-bold">Bolanya keluar lapangan.</h1>
      <p className="mt-3 text-lg text-muted">Halaman ini tidak ada atau sudah pindah.</p>
      <Link href="/" className="button mt-6">Lihat semua tempat</Link>
    </div>
  );
}
