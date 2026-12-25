import { applyDecorators } from "@nestjs/common";
import { IsInt, Matches, Max, Min } from "class-validator";
import { DateTime } from "luxon";
import { registerDecorator } from "class-validator";

/** A real calendar date such as 2026-12-25. */
export function IsDay() {
  return applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "Tanggal tidak benar." }),
    (target: object, propertyName: string | symbol) => registerDecorator({
      name: "isDay", target: target.constructor, propertyName: propertyName as string,
      validator: {
        validate: value => typeof value === "string" && DateTime.fromISO(value).isValid,
        defaultMessage: () => "Tanggal tidak benar.",
      },
    }),
  );
}

export const IsHour = (min = 0, max = 24) => applyDecorators(
  IsInt({ message: "Jam tidak benar." }), Min(min, { message: "Jam tidak benar." }), Max(max, { message: "Jam tidak benar." }),
);

export const IsRupiah = () => applyDecorators(
  IsInt({ message: "Harga harus berupa angka bulat." }),
  Min(1000, { message: "Harga minimal Rp1.000." }), Max(100_000_000, { message: "Harga terlalu besar." }),
);
