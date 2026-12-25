"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/api";
import type { User } from "@/lib/types";
import { Rally } from "./rally";
import { Notice } from "./ui";
import { useUser } from "./user";

/** Only paths on this site, so a crafted link cannot send people elsewhere after signing in. */
const safePath = (path: string | undefined) => (path && /^\/(?![/\\])/.test(path) ? path : undefined);

export function AccountForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const router = useRouter();
  const { refresh } = useUser();
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const isNew = mode === "register";
  const target = safePath(next);
  const query = target ? `?lanjut=${encodeURIComponent(target)}` : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setProblem("");
    try {
      const user = await api<User>(`/auth/${mode}`, "POST", values);
      await refresh();
      router.replace(target ?? (user.role === "owner" ? "/pemilik" : "/"));
    } catch (error) {
      setProblem(messageOf(error));
      setSending(false);
    }
  }

  return (
    <div data-sport={isNew ? "padel" : "badminton"} className="wrap grid items-center gap-16 py-12 md:grid-cols-[minmax(0,26rem)_1fr]">
      <div>
      <h1 className="font-display text-6xl leading-none font-extrabold">{isNew ? "Buat akun" : "Masuk"}</h1>
      <form onSubmit={submit} className="panel mt-6 grid gap-4">
        {isNew && (
          <label className="grid gap-1 font-medium">Nama
            <input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field font-normal" />
          </label>
        )}
        <label className="grid gap-1 font-medium">Email
          <input name="email" type="email" required autoComplete="email" className="field font-normal" />
        </label>
        <label className="grid gap-1 font-medium">Kata sandi
          <input name="password" type="password" required minLength={8} maxLength={100}
            autoComplete={isNew ? "new-password" : "current-password"} className="field font-normal" />
          {isNew && <span className="text-sm font-normal text-muted">Minimal 8 karakter.</span>}
        </label>
        <Notice>{problem}</Notice>
        <button className="button" disabled={sending}>{sending ? "Sebentar…" : isNew ? "Buat akun" : "Masuk"}</button>
      </form>
      <p className="mt-4">
        {isNew ? "Sudah punya akun? " : "Belum punya akun? "}
        <Link className="font-semibold text-court underline" href={isNew ? `/masuk${query}` : `/daftar${query}`}>{isNew ? "Masuk" : "Buat akun"}</Link>
      </p>
      </div>
      <Rally sport={isNew ? "padel" : "badminton"} className="hidden md:block" />
    </div>
  );
}
