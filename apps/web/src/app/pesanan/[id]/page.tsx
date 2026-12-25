import type { Metadata } from "next";
import { RequireUser } from "@/components/require-user";
import { BookingDetail } from "./booking-detail";

export const metadata: Metadata = { title: "Pesanan" };

export default async function BookingPage({ params }: PageProps<"/pesanan/[id]">) {
  return <RequireUser><BookingDetail id={(await params).id} /></RequireUser>;
}
