import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { config } from "./config.js";
import { setup } from "./setup.js";

const app = setup(await NestFactory.create(AppModule, { rawBody: true }));
const docs = new DocumentBuilder().setTitle("Court Booking API").setVersion("1.0").addCookieAuth("session").build();
SwaggerModule.setup("docs", app, () => SwaggerModule.createDocument(app, docs));
await app.listen(config.port);
