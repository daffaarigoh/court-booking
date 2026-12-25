import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UnauthorizedException } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IsBoolean } from "class-validator";
import { CurrentUser, OwnerOnly, Public } from "../auth/auth.guard.js";
import type { SessionUser } from "../auth/auth.service.js";
import { PaymentsService } from "./payments.service.js";
import { MidtransProvider } from "./provider.js";

class TransferAnswerBody {
  @IsBoolean() received: boolean;
}

@ApiTags("Pembayaran")
@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService, private readonly midtrans: MidtransProvider) {}

  @Post("bookings/:id/payments")
  start(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.payments.start(user.id, id);
  }

  @Get("payments/:reference")
  findOne(@CurrentUser() user: SessionUser, @Param("reference") reference: string) {
    return this.payments.findByReference(user.id, reference);
  }

  @HttpCode(204) @Post("payments/:reference/submitted")
  submit(@CurrentUser() user: SessionUser, @Param("reference") reference: string) {
    return this.payments.submitTransfer(user.id, reference);
  }

  @OwnerOnly() @Get("owner/transfers")
  transfers(@CurrentUser() user: SessionUser) {
    return this.payments.transfers(user.id);
  }

  @OwnerOnly() @HttpCode(200) @Post("owner/transfers/:id")
  async answer(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string, @Body() body: TransferAnswerBody) {
    return { outcome: await this.payments.answerTransfer(user.id, id, body.received) };
  }

  @Public() @HttpCode(200) @Post("webhooks/midtrans")
  async webhook(@Body() body: Record<string, unknown>) {
    const event = this.midtrans.readNotification(body);
    if (!event) throw new UnauthorizedException("Invalid signature");
    return { outcome: event === "ignored" ? event : await this.payments.applyEvent(event) };
  }
}
