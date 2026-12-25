"use client";

import { Failed } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap py-10"><Failed message="Halaman ini belum bisa dimuat. Servernya mungkin sedang sibuk." onRetry={reset} /></div>;
}
