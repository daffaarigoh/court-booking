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
  /** Shared with the payment provider, to prove that a webhook really came from it. */
  webhookSecret: read("PAYMENT_WEBHOOK_SECRET", "local-webhook-secret"),
  /** Where the payment provider sends its webhooks. */
  webhookUrl: process.env.PAYMENT_WEBHOOK_URL ?? `http://127.0.0.1:${process.env.PORT ?? 4010}/webhooks/payments`,
  /** Turn on when the site is served over HTTPS. */
  secureCookies: process.env.SECURE_COOKIES === "true",
};

export const HOLD_MINUTES = 10;
export const MAX_ACTIVE_HOLDS = 3;
export const MAX_HOURS = 3;
export const MAX_DAYS_AHEAD = 30;
