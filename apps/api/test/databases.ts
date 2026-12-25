/** Each worker gets its own database, so test files can run at the same time. */
export const WORKERS = Number(process.env.TEST_WORKERS ?? (process.env.CI ? 3 : 1));

const base = process.env.TEST_DATABASE_URL ?? "postgres://court:court@127.0.0.1:5440/postgres";
const redis = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6390";

export const databaseName = (worker: number) => `court_${worker}_test`;
export const adminUrl = base;
export function databaseUrl(worker: number) {
  const url = new URL(base);
  url.pathname = `/${databaseName(worker)}`;
  return url.href;
}
export const redisUrl = (worker: number) => `${redis}/${worker}`;
