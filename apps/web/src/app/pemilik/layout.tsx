import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RequireUser } from "@/components/require-user";
import { OwnerFrame } from "@/components/venue-context";

export const metadata: Metadata = { title: "Kelola tempat" };

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return <RequireUser owner><OwnerFrame>{children}</OwnerFrame></RequireUser>;
}
