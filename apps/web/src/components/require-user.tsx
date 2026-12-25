"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Loading } from "./ui";
import { useUser } from "./user";

/** Friendly page for signed-out visitors. The API checks access itself. */
export function RequireUser({ owner = false, children }: { owner?: boolean; children: ReactNode }) {
  const { user } = useUser();
  const pathname = usePathname();
  if (user === undefined) return <div className="wrap"><Loading /></div>;
  if (user === null) {
    return (
      <div className="wrap py-16">
        <h1 className="font-display text-4xl font-bold">Masuk dulu, ya.</h1>
        <p className="mt-2 text-muted">Halaman ini hanya bisa dibuka setelah masuk.</p>
        <Link href={`/masuk?lanjut=${encodeURIComponent(pathname)}`} className="button mt-5">Masuk</Link>
      </div>
    );
  }
  if (owner && user.role !== "owner") {
    return (
      <div className="wrap py-16">
        <h1 className="font-display text-4xl font-bold">Khusus pemilik tempat.</h1>
        <p className="mt-2 text-muted">Akunmu terdaftar sebagai penyewa.</p>
        <Link href="/pesanan" className="button mt-5">Buka pesananku</Link>
      </div>
    );
  }
  return children;
}
