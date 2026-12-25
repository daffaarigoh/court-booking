import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow-condensed/700.css";
import "./globals.css";
import { Header } from "@/components/header";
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
        <UserProvider>
          <Header />
          <main id="isi" className="flex-1">{children}</main>
        </UserProvider>
        <footer className="mt-16 border-t border-line py-6 text-sm text-muted">
          <div className="wrap">Proyek demo. Semua tempat, orang, dan pembayaran di sini fiktif.</div>
        </footer>
      </body>
    </html>
  );
}
