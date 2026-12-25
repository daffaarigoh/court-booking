import type { Metadata } from "next";
import { RequireUser } from "@/components/require-user";
import { NewVenue } from "./new-venue";

export const metadata: Metadata = { title: "Daftarkan tempat" };

export default function Page() {
  return <RequireUser><NewVenue /></RequireUser>;
}
