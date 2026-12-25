import { HttpException, Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";

/** Ten attempts a minute for each address and email together. */
@Injectable()
export class LoginThrottle extends ThrottlerGuard {
  protected override async getTracker(request: Request) {
    const email = (request.body as { email?: unknown } | undefined)?.email;
    return `${request.ip}|${typeof email === "string" ? email.trim().toLowerCase() : ""}`;
  }

  protected override async throwThrottlingException(): Promise<void> {
    throw new HttpException("Terlalu banyak percobaan. Coba lagi sebentar lagi.", 429);
  }
}
