import { ValidationPipe, type INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";

/** Shared by the server and the tests, so both behave the same. */
export function setup(app: INestApplication) {
  // Only the web server on the private network may tell us the visitor's address.
  (app as NestExpressApplication).set("trust proxy", "loopback, linklocal, uniquelocal");
  (app as NestExpressApplication).disable("x-powered-by");
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
  return app;
}
