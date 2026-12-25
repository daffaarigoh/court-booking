import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IsInt, IsUUID, Max, Min } from "class-validator";
import { CurrentUser } from "../auth/auth.guard.js";
import type { SessionUser } from "../auth/auth.service.js";
import { IsDay, IsHour } from "../common/dto.js";
import { MAX_HOURS } from "../config.js";
import { BookingsService } from "./bookings.service.js";

class CreateBookingBody {
  @IsUUID() courtId: string;
  @IsDay() date: string;
  @IsHour(0, 23) startHour: number;
  @IsInt() @Min(1) @Max(MAX_HOURS, { message: `Maksimal ${MAX_HOURS} jam.` }) hours: number;
}

@ApiTags("Pesanan")
@Controller("bookings")
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  create(@CurrentUser() user: SessionUser, @Body() body: CreateBookingBody) {
    return this.bookings.create(user.id, body);
  }

  @Get()
  findAll(@CurrentUser() user: SessionUser) {
    return this.bookings.findAll(user.id);
  }

  @Get(":id")
  findOne(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.bookings.findOne(user.id, id);
  }

  @HttpCode(200) @Post(":id/cancel")
  cancel(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.bookings.cancel(user.id, id);
  }
}
