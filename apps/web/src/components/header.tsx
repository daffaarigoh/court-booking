"use client";

import { motion } from "motion/react";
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

  const link = (href: string, label: string, className = "") => {
    const active = pathname.startsWith(href);
    return (
      <Link href={href} aria-current={active ? "page" : undefined} className={`relative rounded px-2 py-2 font-medium hover:text-ball sm:px-3 ${className}`}>
        {label}
        {active && <motion.span layoutId="nav" className="absolute inset-x-2 -bottom-0.5 h-1 rounded-full bg-ball sm:inset-x-3" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
      </Link>
    );
  };

  return (
    <header className="bg-ink text-white">
      <div className="wrap flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 font-display text-2xl leading-none font-extrabold tracking-tight whitespace-nowrap">
          {/* The ball drops in again on every page. */}
          <span key={pathname} aria-hidden="true" className="bounce-in size-5 rounded-full bg-ball shadow-[inset_-4px_-4px_0_#b9cd2c]" />
          <span>Court<span className="max-sm:sr-only"> Booking</span></span>
        </Link>
        <nav aria-label="Utama" className="flex min-h-10 items-center text-sm sm:text-base">
          {user?.role === "owner" ? link("/pemilik", "Kelola") : link("/daftarkan-tempat", "Daftarkan tempat", user ? "max-sm:hidden" : "")}
          {user && link("/pesanan", "Pesanan")}
          {user && link("/akun", "Akun")}
          {user && <button type="button" onClick={signOut} className="rounded px-2 py-2 font-medium hover:text-ball sm:px-3">Keluar</button>}
          {user === null && link("/masuk", "Masuk")}
        </nav>
      </div>
    </header>
  );
}
