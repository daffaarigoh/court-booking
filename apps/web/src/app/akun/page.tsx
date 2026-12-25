import type { Metadata } from "next";
import { RequireUser } from "@/components/require-user";
import { Account } from "./account";

export const metadata: Metadata = { title: "Akun" };

export default function Page() {
  return <RequireUser><Account /></RequireUser>;
}
