import { BadGatewayException, Injectable, Logger } from "@nestjs/common";
import { createHash, timingSafeEqual } from "node:crypto";
import { config, HOLD_MINUTES } from "../config.js";

export type PaymentEvent = { eventId: string; reference: string; status: "paid" | "failed"; amount: number };
export type Checkout = { reference: string; amount: number; bookingId: string };

/** What the app needs to take a payment: the page where the customer pays. */
export abstract class PaymentProvider {
  abstract readonly name: string;
  abstract checkout(payment: Checkout): Promise<{ url: string }>;
}

/** A bank transfer straight to the venue. The owner checks the account and confirms it. */
@Injectable()
export class TransferProvider extends PaymentProvider {
  readonly name = "transfer";

  async checkout({ reference }: Checkout) {
    return { url: `/bayar/${reference}` };
  }
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Cards, e-wallets, QRIS, and virtual accounts through Midtrans Snap. */
@Injectable()
export class MidtransProvider extends PaymentProvider {
  readonly name = "midtrans";
  private readonly logger = new Logger(MidtransProvider.name);

  async checkout({ reference, amount, bookingId }: Checkout) {
    const response = await fetch(config.midtrans.snapUrl, {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: {
        "content-type": "application/json", accept: "application/json",
        authorization: `Basic ${Buffer.from(`${config.midtrans.serverKey}:`).toString("base64")}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: reference, gross_amount: amount },
        expiry: { unit: "minutes", duration: HOLD_MINUTES },
        callbacks: { finish: `${config.siteUrl}/pesanan/${bookingId}` },
      }),
    }).catch((error: unknown) => { this.logger.error("Midtrans cannot be reached", error); });
    const answer = await response?.json().catch(() => null) as { redirect_url?: unknown } | null | undefined;
    if (!response?.ok || typeof answer?.redirect_url !== "string") {
      if (response) this.logger.error(`Midtrans answered ${response.status}`);
      throw new BadGatewayException("Layanan pembayaran sedang bermasalah. Coba lagi sebentar lagi.");
    }
    return { url: answer.redirect_url };
  }

  /** Returns null for a false signature, and "ignored" for steps that do not end the payment. */
  readNotification(body: Record<string, unknown>): PaymentEvent | "ignored" | null {
    const { serverKey } = config.midtrans;
    const reference = text(body.order_id);
    const given = Buffer.from(text(body.signature_key), "hex");
    const expected = createHash("sha512").update(reference + text(body.status_code) + text(body.gross_amount) + serverKey).digest();
    if (!serverKey || given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

    const state = text(body.transaction_status);
    const paid = state === "settlement" || (state === "capture" && (body.fraud_status ?? "accept") === "accept");
    // After "deny" the customer can still try another method on the same page, so that payment stays open.
    const failed = state === "expire" || state === "cancel" || state === "failure";
    if (!paid && !failed) return "ignored";
    return { eventId: `${text(body.transaction_id)}:${state}`, reference, amount: Number(body.gross_amount), status: paid ? "paid" : "failed" };
  }
}
