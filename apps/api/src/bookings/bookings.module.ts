import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { BookingsController } from "./bookings.controller.js";
import { BookingsService } from "./bookings.service.js";
import { HoldProcessor, HoldQueue, HOLDS } from "./hold-queue.js";

@Module({
  imports: [BullModule.registerQueue({ name: HOLDS })],
  controllers: [BookingsController],
  providers: [BookingsService, HoldQueue, HoldProcessor],
  exports: [HoldQueue],
})
export class BookingsModule {}
