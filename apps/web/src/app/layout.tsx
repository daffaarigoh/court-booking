import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "./globals.css";
import { Header } from "@/components/header";
import { Motion } from "@/components/motion";
import { UserProvider } from "@/components/user";

export const metadata: Metadata = {
  title: { default: "Court Booking — sewa lapangan olahraga", template: "%s — Court Booking" },
  description: "Lihat jam kosong lapangan futsal, badminton, dan padel, lalu pesan langsung.",
};
export const viewport: Viewport = { themeColor: "#10203d" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="flex min-h-dvh flex-col">
        <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-ball focus:p-3">Langsung ke isi</a>
        <Motion>
          <UserProvider>
            <Header />
            <main id="isi" className="flex-1 overflow-x-clip">{children}</main>
          </UserProvider>
        </Motion>
        <footer className="mt-16 border-t border-line py-6 text-sm text-muted">
          <div className="wrap flex flex-wrap justify-between gap-3">
            <p>Court Booking. Jam yang tampil kosong memang kosong.</p>
            <Link href="/daftarkan-tempat" className="font-semibold text-ink underline">Punya lapangan? Daftarkan tempatmu</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
