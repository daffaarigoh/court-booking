import { Module } from "@nestjs/common";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsService } from "./payments.service.js";
import { PaymentProvider, SimulatedProvider } from "./provider.js";

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, SimulatedProvider, { provide: PaymentProvider, useExisting: SimulatedProvider }],
})
export class PaymentsModule {}
