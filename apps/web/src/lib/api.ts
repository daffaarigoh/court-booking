"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T = void>(path: string, method = "GET", body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method, cache: "no-store",
      ...(body && { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
    });
  } catch {
    throw new ApiError(0, "Tidak bisa terhubung. Periksa internetmu, lalu coba lagi.");
  }
  const data = await response.json().catch(() => null) as { message?: string | string[] } | null;
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new ApiError(response.status, response.status < 500 && message ? message : "Ada gangguan di server. Coba lagi sebentar lagi.");
  }
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Ada yang tidak beres. Coba lagi.");

type State<T> = { path: string | null; data?: T; error?: ApiError };

/** Loads a path, and loads it again on demand or every few seconds while the page is visible. */
export function useApi<T>(path: string | null, refreshMs?: number) {
  const [state, setState] = useState<State<T>>({ path });
  // A slow answer for an earlier path must not replace the current one.
  const wanted = useRef(path);
  useEffect(() => { wanted.current = path; }, [path]);

  const load = useCallback(async () => {
    if (!path) return;
    try {
      const data = await api<T>(path);
      if (wanted.current === path) setState({ path, data });
    } catch (error) {
      if (wanted.current !== path) return;
      setState(previous => ({
        path, error: error as ApiError,
        // A failed refresh keeps what is already on screen.
        data: previous.path === path ? previous.data : undefined,
      }));
    }
  }, [path]);

  useEffect(() => {
    let active = true;
    const run = () => { if (active && document.visibilityState === "visible") void load(); };
    const first = setTimeout(run);
    const timer = refreshMs ? setInterval(run, refreshMs) : undefined;
    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load, refreshMs]);

  const current = state.path === path ? state : undefined;
  return { data: current?.data, error: current?.error, reload: load };
}
