"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useApi } from "@/lib/api";
import type { User } from "@/lib/types";

type UserState = { user: User | null | undefined; refresh: () => Promise<void> };
const Context = createContext<UserState>({ user: undefined, refresh: async () => {} });

/** `undefined` while checking, `null` when signed out. */
export const useUser = () => useContext(Context);

export function UserProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<User>("/auth/me");
  const user = error?.status === 401 ? null : data;
  return <Context value={{ user, refresh: reload }}>{children}</Context>;
}
