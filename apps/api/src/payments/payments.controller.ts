import {
  Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req, UnauthorizedException, type RawBodyRequest,
} from "@nestjs/common";
import { ApiExcludeEndpoint, ApiTags } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import type { Request } from "express";
import { CurrentUser, Public } from "../auth/auth.guard.js";
import type { SessionUser } from "../auth/auth.service.js";
import { PaymentsService } from "./payments.service.js";
import { PaymentProvider, SimulatedProvider } from "./provider.js";

class SimulateBody {
  @IsIn(["paid", "failed"]) status: "paid" | "failed";
}

@ApiTags("Pembayaran")
@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly provider: PaymentProvider,
    private readonly simulator: SimulatedProvider,
  ) {}

  @Post("bookings/:id/payments")
  start(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.payments.start(user.id, id);
  }

  @Get("payments/:reference")
  findOne(@CurrentUser() user: SessionUser, @Param("reference") reference: string) {
    return this.payments.findByReference(user.id, reference);
  }

  @Public() @HttpCode(200) @Post("webhooks/payments")
  async webhook(@Req() request: RawBodyRequest<Request>, @Headers("x-payment-signature") signature?: string) {
    const event = request.rawBody && this.provider.readWebhook(request.rawBody, signature);
    if (!event) throw new UnauthorizedException("Invalid webhook signature");
    return { outcome: await this.payments.applyEvent(event) };
  }

  /** Plays the part of the bank or e-wallet on the simulated payment page. */
  @ApiExcludeEndpoint() @HttpCode(204) @Post("simulator/payments/:reference")
  async simulate(@CurrentUser() user: SessionUser, @Param("reference") reference: string, @Body() body: SimulateBody) {
    const payment = await this.payments.findByReference(user.id, reference);
    await this.simulator.deliver(payment.reference, payment.amount, body.status);
  }
}
