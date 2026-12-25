import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";

export const metadata: Metadata = { title: "Daftar" };

export default async function Page({ searchParams }: PageProps<"/daftar">) {
  const { lanjut } = await searchParams;
  return <AccountForm mode="register" next={typeof lanjut === "string" ? lanjut : undefined} />;
}
