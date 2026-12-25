import { Controller, Get, NotFoundException, Param, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { Public } from "../auth/auth.guard.js";
import { IsDay } from "../common/dto.js";
import { addDays, todayIn } from "../common/time.js";
import { MAX_DAYS_AHEAD } from "../config.js";
import type { Db } from "../db/client.js";
import { InjectDb } from "../db/db.module.js";
import { courts, openingHours, sport, venues } from "../db/schema.js";
import { daySlots } from "./availability.js";

type Sport = (typeof sport.enumValues)[number];

class VenueQuery {
  @IsOptional() @IsIn(sport.enumValues) sport?: Sport;
  @IsOptional() @IsString() @MaxLength(80) q?: string;
}

class DayQuery {
  @IsDay() date: string;
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

@ApiTags("Tempat")
@Public()
@Controller("venues")
export class VenuesController {
  constructor(@InjectDb() private readonly db: Db) {}

  @Get()
  findAll(@Query() { sport: wanted, q }: VenueQuery) {
    const text = q?.trim() && `%${escapeLike(q.trim())}%`;
    return this.db.select({
      slug: venues.slug, name: venues.name, city: venues.city, description: venues.description,
      sports: sql<Sport[]>`array_agg(distinct ${courts.sport}::text)`,
      mainSport: sql<Sport>`mode() within group (order by ${courts.sport})`,
      courtCount: sql<number>`count(*)::int`,
      priceFrom: sql<number>`min(${courts.basePrice})`,
    }).from(venues).innerJoin(courts, eq(courts.venueId, venues.id))
      .where(and(
        eq(courts.active, true),
        wanted && eq(courts.sport, wanted),
        text ? or(ilike(venues.name, text), ilike(venues.city, text)) : undefined,
      ))
      .groupBy(venues.id).orderBy(asc(venues.name));
  }

  @Get(":slug")
  async findOne(@Param("slug") slug: string) {
    const venue = await this.find(slug);
    const [courtList, hours] = await Promise.all([
      this.activeCourts(venue.id),
      this.db.select({ weekday: openingHours.weekday, openHour: openingHours.openHour, closeHour: openingHours.closeHour })
        .from(openingHours).where(eq(openingHours.venueId, venue.id)).orderBy(openingHours.weekday),
    ]);
    const { ownerId: _, bankName: _name, bankAccount: _account, bankHolder: _holder, ...details } = venue;
    const today = todayIn(venue.timezone);
    return { ...details, courts: courtList, hours, today, lastDay: addDays(today, MAX_DAYS_AHEAD) };
  }

  @Get(":slug/availability")
  async availability(@Param("slug") slug: string, @Query() { date }: DayQuery) {
    const venue = await this.find(slug);
    const slots = await daySlots(this.db, venue, await this.activeCourts(venue.id), date);
    return Object.fromEntries(slots);
  }

  private async find(slug: string) {
    const [venue] = await this.db.select().from(venues).where(eq(venues.slug, slug));
    if (!venue) throw new NotFoundException("Tempat tidak ditemukan.");
    return venue;
  }

  private activeCourts(venueId: string) {
    return this.db.select({ id: courts.id, name: courts.name, sport: courts.sport, basePrice: courts.basePrice })
      .from(courts).where(and(eq(courts.venueId, venueId), eq(courts.active, true))).orderBy(courts.sport, courts.name);
  }
}
