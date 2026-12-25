import "server-only";

const base = process.env.API_URL ?? "http://127.0.0.1:4010";

/** Reads public data while the page is rendered. Returns null for a page that does not exist. */
export async function read<T>(path: string): Promise<T | null> {
  const response = await fetch(base + path, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The API answered ${response.status} for ${path}`);
  return response.json() as Promise<T>;
}
