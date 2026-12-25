import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AnyUser, CurrentUser, OwnerOnly } from "../auth/auth.guard.js";
import type { SessionUser } from "../auth/auth.service.js";
import {
  ClosureBody, EditCourtBody, NewCourtBody, NewVenueBody, OpeningHoursBody, PriceRulesBody, ReportQuery, ScheduleQuery, VenueBody,
} from "./owner.dto.js";
import { OwnerService } from "./owner.service.js";

@ApiTags("Pemilik")
@OwnerOnly()
@Controller("owner")
export class OwnerController {
  constructor(private readonly owner: OwnerService) {}

  @Get("venues")
  venues(@CurrentUser() user: SessionUser) {
    return this.owner.venues(user.id);
  }

  /** Registering a venue is what turns a renter into an owner. */
  @AnyUser() @Post("venues")
  addVenue(@CurrentUser() user: SessionUser, @Body() body: NewVenueBody) {
    return this.owner.addVenue(user.id, body);
  }

  @HttpCode(204) @Put("venues/:id")
  editVenue(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string, @Body() body: VenueBody) {
    return this.owner.editVenue(user.id, id, body);
  }

  @HttpCode(204) @Put("venues/:id/opening-hours")
  setOpeningHours(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string, @Body() body: OpeningHoursBody) {
    return this.owner.setOpeningHours(user.id, id, body);
  }

  @Post("courts")
  addCourt(@CurrentUser() user: SessionUser, @Body() body: NewCourtBody) {
    return this.owner.addCourt(user.id, body);
  }

  @Patch("courts/:id")
  editCourt(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string, @Body() body: EditCourtBody) {
    return this.owner.editCourt(user.id, id, body);
  }

  @HttpCode(204) @Put("courts/:id/price-rules")
  setPriceRules(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string, @Body() body: PriceRulesBody) {
    return this.owner.setPriceRules(user.id, id, body);
  }

  @Get("schedule")
  schedule(@CurrentUser() user: SessionUser, @Query() query: ScheduleQuery) {
    return this.owner.schedule(user.id, query.venueId, query.date);
  }

  @Post("closures")
  close(@CurrentUser() user: SessionUser, @Body() body: ClosureBody) {
    return this.owner.close(user.id, body);
  }

  /** Cancels a booking with a full refund, or reopens closed hours. */
  @HttpCode(204) @Post("reservations/:id/cancel")
  cancel(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.owner.cancelReservation(user.id, id);
  }

  @Get("refunds")
  refunds(@CurrentUser() user: SessionUser) {
    return this.owner.refunds(user.id);
  }

  @HttpCode(204) @Post("refunds/:id/complete")
  completeRefund(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.owner.completeRefund(user.id, id);
  }

  @Get("report")
  report(@CurrentUser() user: SessionUser, @Query() query: ReportQuery) {
    return this.owner.report(user.id, query.venueId, query.from, query.to);
  }
}
