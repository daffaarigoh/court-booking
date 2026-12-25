import { databaseUrl, redisUrl, WORKERS } from "./databases.js";

const worker = ((Number(process.env.VITEST_POOL_ID ?? 1) - 1) % WORKERS) + 1;
process.env.DATABASE_URL = databaseUrl(worker);
process.env.REDIS_URL = redisUrl(worker);
