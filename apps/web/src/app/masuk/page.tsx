import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function Page({ searchParams }: PageProps<"/masuk">) {
  const { lanjut } = await searchParams;
  return <AccountForm mode="login" next={typeof lanjut === "string" ? lanjut : undefined} />;
}
