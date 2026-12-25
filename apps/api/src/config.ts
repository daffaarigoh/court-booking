/** Settings from the environment. The defaults match docker-compose.yml for local work. */
const production = process.env.NODE_ENV === "production";

function read(name: string, fallback: string) {
  const value = process.env[name];
  if (value) return value;
  if (production) throw new Error(`${name} is required in production`);
  return fallback;
}

export const config = {
  port: Number(process.env.PORT ?? 4010),
  databaseUrl: read("DATABASE_URL", "postgres://court:court@127.0.0.1:5440/court"),
  redisUrl: read("REDIS_URL", "redis://127.0.0.1:6390"),
  /** The website's own address. Midtrans sends people back here after paying. */
  siteUrl: process.env.SITE_URL ?? "http://127.0.0.1:3010",
  /** With a server key, renters pay through Midtrans. Without one, they transfer to the venue's bank account. */
  midtrans: {
    serverKey: process.env.MIDTRANS_SERVER_KEY ?? "",
    snapUrl: process.env.MIDTRANS_PRODUCTION === "true"
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions",
  },
  /** Turn on when the site is served over HTTPS. */
  secureCookies: process.env.SECURE_COOKIES === "true",
};

export const HOLD_MINUTES = 10;
/** How long an owner has to check a bank transfer before the hours are released. */
export const CONFIRM_HOURS = 12;
export const MAX_VENUES = 10;
export const MAX_ACTIVE_HOLDS = 3;
export const MAX_HOURS = 3;
export const MAX_DAYS_AHEAD = 30;
