import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { Injectable, Logger } from "@nestjs/common";
import type { Job, Queue } from "bullmq";
import { and, eq, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { InjectDb } from "../db/db.module.js";
import { reservations } from "../db/schema.js";

export const HOLDS = "holds";
type HoldJob = { reservationId: string };

@Injectable()
export class HoldQueue {
  private readonly logger = new Logger(HoldQueue.name);
  constructor(@InjectQueue(HOLDS) private readonly queue: Queue<HoldJob>) {}

  /** Not awaited: a booking never waits for Redis, or fails because Redis is down. */
  scheduleExpiry(reservationId: string, expiresAt: Date) {
    this.queue.add("expire", { reservationId }, {
      delay: Math.max(0, expiresAt.getTime() - Date.now()) + 500,
      attempts: 5, backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: true, removeOnFail: 100,
    }).catch((error: unknown) => {
      // The booking stays valid: lapsed holds are also ignored whenever the schedule is read or booked.
      this.logger.error(`Could not schedule the end of hold ${reservationId}`, error);
    });
  }
}

@Processor(HOLDS)
export class HoldProcessor extends WorkerHost {
  constructor(@InjectDb() private readonly db: Db) {
    super();
  }

  async process(job: Job<HoldJob>) {
    await this.db.update(reservations).set({ status: "expired" }).where(and(
      eq(reservations.id, job.data.reservationId),
      eq(reservations.status, "held"),
      lte(reservations.holdExpiresAt, sql`now()`),
    ));
  }
}
