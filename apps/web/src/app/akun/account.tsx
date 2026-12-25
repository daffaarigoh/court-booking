"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "@/components/ui";
import { useUser } from "@/components/user";
import { api, messageOf } from "@/lib/api";

export function Account() {
  const { user } = useUser();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setResult(null);
    try {
      await api("/auth/password", "POST", Object.fromEntries(new FormData(form)));
      form.reset();
      setResult({ ok: true, text: "Kata sandi diganti. Perangkat lain sudah dikeluarkan." });
    } catch (error) {
      setResult({ ok: false, text: messageOf(error) });
    }
  }

  return (
    <div className="wrap max-w-xl py-10">
      <h1 className="font-display text-6xl leading-none font-extrabold">{user?.name}</h1>
      <p className="mt-2 text-muted">{user?.email}</p>
      <form onSubmit={submit} className="panel mt-6 grid gap-4">
        <h2 className="font-display text-2xl font-bold">Ganti kata sandi</h2>
        <label className="grid gap-1 font-medium">Kata sandi lama<input name="current" type="password" required minLength={8} maxLength={100} autoComplete="current-password" className="field font-normal" /></label>
        <label className="grid gap-1 font-medium">Kata sandi baru<input name="password" type="password" required minLength={8} maxLength={100} autoComplete="new-password" className="field font-normal" /></label>
        {result && <Notice tone={result.ok ? "good" : "clay"}>{result.text}</Notice>}
        <button className="button">Ganti kata sandi</button>
      </form>
    </div>
  );
}
