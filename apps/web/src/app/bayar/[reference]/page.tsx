import type { Metadata } from "next";
import { RequireUser } from "@/components/require-user";
import { PaymentSimulator } from "./payment-simulator";

export const metadata: Metadata = { title: "Simulasi pembayaran" };

export default async function PaymentPage({ params }: PageProps<"/bayar/[reference]">) {
  return <RequireUser><PaymentSimulator reference={(await params).reference} /></RequireUser>;
}
