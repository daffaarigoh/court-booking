import type { Metadata } from "next";
import { RequireUser } from "@/components/require-user";
import { TransferPayment } from "./transfer-payment";

export const metadata: Metadata = { title: "Pembayaran" };

export default async function PaymentPage({ params }: PageProps<"/bayar/[reference]">) {
  return <RequireUser><TransferPayment reference={(await params).reference} /></RequireUser>;
}
