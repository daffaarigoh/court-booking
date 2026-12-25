import { Module } from "@nestjs/common";
import { BookingsModule } from "../bookings/bookings.module.js";
import { config } from "../config.js";
import { PaymentsController } from "./payments.controller.js";
import { PaymentsService } from "./payments.service.js";
import { MidtransProvider, PaymentProvider, TransferProvider } from "./provider.js";

@Module({
  imports: [BookingsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, MidtransProvider, TransferProvider, {
    provide: PaymentProvider, inject: [MidtransProvider, TransferProvider],
    useFactory: (midtrans: MidtransProvider, transfer: TransferProvider) => (config.midtrans.serverKey ? midtrans : transfer),
  }],
})
export class PaymentsModule {}
