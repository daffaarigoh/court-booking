import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";
import type pg from "pg";
import { config } from "../config.js";
import { connect, type Db } from "./client.js";

const POOL = Symbol("POOL");
export const DB = Symbol("DB");
export const InjectDb = () => Inject(DB);

const connection = { provide: "CONNECTION", useFactory: () => connect(config.databaseUrl) };

@Injectable()
class PoolCloser implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: pg.Pool) {}
  async onApplicationShutdown() {
    await this.pool.end();
  }
}

@Global()
@Module({
  providers: [
    connection,
    { provide: POOL, inject: ["CONNECTION"], useFactory: (c: { pool: pg.Pool }) => c.pool },
    { provide: DB, inject: ["CONNECTION"], useFactory: (c: { db: Db }) => c.db },
    PoolCloser,
  ],
  exports: [DB],
})
export class DbModule {}
