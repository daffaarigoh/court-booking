import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsUUID, Length, Max, Min, ValidateNested,
} from "class-validator";
import { IsDay, IsHour, IsRupiah } from "../common/dto.js";
import { sport } from "../db/schema.js";

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);
const Name = () => Length(2, 60, { message: "Nama harus 2 sampai 60 karakter." });

export class NewCourtBody {
  @IsUUID() venueId: string;
  @Transform(trim) @Name() name: string;
  @IsIn(sport.enumValues) sport: (typeof sport.enumValues)[number];
  @IsRupiah() basePrice: number;
}

export class EditCourtBody {
  @IsOptional() @Transform(trim) @Name() name?: string;
  @IsOptional() @IsRupiah() basePrice?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class PriceRuleBody {
  @Transform(trim) @Length(2, 40, { message: "Nama harga harus 2 sampai 40 karakter." }) label: string;
  @IsArray() @ArrayMinSize(1, { message: "Pilih minimal satu hari." }) @ArrayUnique()
  @IsInt({ each: true }) @Min(1, { each: true }) @Max(7, { each: true }) weekdays: number[];
  @IsHour(0, 23) startHour: number;
  @IsHour(1, 24) endHour: number;
  @IsRupiah() price: number;
}

export class PriceRulesBody {
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => PriceRuleBody) rules: PriceRuleBody[];
}

class OpeningBody {
  @IsInt() @Min(1) @Max(7) weekday: number;
  @IsHour(0, 23) openHour: number;
  @IsHour(1, 24) closeHour: number;
}

export class OpeningHoursBody {
  @IsArray() @ArrayMaxSize(7) @ArrayUnique((day: OpeningBody) => day.weekday)
  @ValidateNested({ each: true }) @Type(() => OpeningBody) hours: OpeningBody[];
}

export class ClosureBody {
  @IsUUID() courtId: string;
  @IsDay() date: string;
  @IsHour(0, 23) startHour: number;
  @IsHour(1, 24) endHour: number;
  @Transform(trim) @Length(2, 100, { message: "Tulis alasan singkat." }) note: string;
}

export class ScheduleQuery {
  @IsUUID() venueId: string;
  @IsDay() date: string;
}

export class ReportQuery {
  @IsUUID() venueId: string;
  @IsDay() from: string;
  @IsDay() to: string;
}
