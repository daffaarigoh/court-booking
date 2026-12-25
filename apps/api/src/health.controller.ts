import { Controller, Get } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { sql } from "drizzle-orm";
import { Public } from "./auth/auth.guard.js";
import type { Db } from "./db/client.js";
import { InjectDb } from "./db/db.module.js";

@ApiExcludeController()
@Public()
@Controller("health")
export class HealthController {
  constructor(@InjectDb() private readonly db: Db) {}

  @Get()
  async check() {
    await this.db.execute(sql`select 1`);
    return { ok: true };
  }
}
