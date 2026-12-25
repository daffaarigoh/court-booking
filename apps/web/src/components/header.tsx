"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useUser } from "./user";

export function Header() {
  const { user, refresh } = useUser();
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await api("/auth/logout", "POST").catch(() => {});
    await refresh();
    router.push("/");
  }

  const link = (href: string, label: string) => (
    <Link href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}
      className="rounded px-2 py-2 font-medium aria-[current]:underline aria-[current]:decoration-ball aria-[current]:decoration-4 aria-[current]:underline-offset-8 hover:underline sm:px-3">
      {label}
    </Link>
  );

  return (
    <header className="bg-ink text-white">
      <div className="wrap flex h-16 items-center justify-between gap-3">
        <Link href="/" className="font-display text-2xl leading-none font-bold tracking-tight">
          Court<span className="text-ball">Booking</span>
        </Link>
        <nav aria-label="Utama" className="flex min-h-10 items-center text-sm sm:text-base">
          {user?.role === "owner" && link("/pemilik", "Kelola")}
          {user && link("/pesanan", "Pesanan")}
          {user && <button type="button" onClick={signOut} className="rounded px-2 py-2 font-medium hover:underline sm:px-3">Keluar</button>}
          {user === null && link("/masuk", "Masuk")}
        </nav>
      </div>
    </header>
  );
}
