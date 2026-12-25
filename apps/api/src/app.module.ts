import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { BookingsModule } from "./bookings/bookings.module.js";
import { config } from "./config.js";
import { DbModule } from "./db/db.module.js";
import { HealthController } from "./health.controller.js";
import { OwnerModule } from "./owner/owner.module.js";
import { PaymentsModule } from "./payments/payments.module.js";
import { VenuesController } from "./venues/venues.controller.js";

@Module({
  imports: [
    BullModule.forRoot({ connection: { url: config.redisUrl } }),
    DbModule, AuthModule, BookingsModule, PaymentsModule, OwnerModule,
  ],
  controllers: [VenuesController, HealthController],
})
export class AppModule {}
