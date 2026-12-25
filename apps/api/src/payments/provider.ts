import { Injectable } from "@nestjs/common";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";

export type PaymentEvent = { eventId: string; reference: string; status: "paid" | "failed"; amount: number };

/** What the app needs from a payment service. Midtrans could be added as a second implementation. */
export abstract class PaymentProvider {
  abstract readonly name: string;
  /** Opens a payment and returns the page where the customer pays. */
  abstract checkout(reference: string, amount: number): Promise<{ url: string }>;
  /** Returns the event only when the signature is genuine. */
  abstract readWebhook(rawBody: Buffer, signature: string | undefined): PaymentEvent | null;
}

const sign = (body: Buffer | string) => createHmac("sha256", config.webhookSecret).update(body).digest();

function isEvent(value: unknown): value is PaymentEvent {
  const event = value as Partial<PaymentEvent> | null;
  return typeof event?.eventId === "string" && typeof event.reference === "string"
    && Number.isSafeInteger(event.amount) && (event.status === "paid" || event.status === "failed");
}

/** Stands in for a real payment service. It only talks to the app through signed webhooks, like a real one. */
@Injectable()
export class SimulatedProvider extends PaymentProvider {
  readonly name = "simulated";

  async checkout(reference: string) {
    return { url: `/bayar/${reference}` };
  }

  readWebhook(rawBody: Buffer, signature: string | undefined) {
    const given = Buffer.from(signature ?? "", "hex");
    const expected = sign(rawBody);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    try {
      const event: unknown = JSON.parse(rawBody.toString("utf8"));
      return isEvent(event) ? event : null;
    } catch {
      return null;
    }
  }

  /** The simulator's side: sends the result to the app over HTTP. */
  async deliver(reference: string, amount: number, status: PaymentEvent["status"]) {
    const event: PaymentEvent = { eventId: randomUUID(), reference, amount, status };
    const body = JSON.stringify(event);
    const response = await fetch(config.webhookUrl, {
      method: "POST", body, signal: AbortSignal.timeout(10_000),
      headers: { "content-type": "application/json", "x-payment-signature": sign(body).toString("hex") },
    });
    if (!response.ok) throw new Error(`Webhook answered ${response.status}`);
  }
}
