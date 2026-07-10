import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // CORS: soporta lista separada por comas (produccion + dev).
  const raw = process.env.API_CORS_ORIGIN ?? "http://localhost:3000";
  const origins = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origins.length === 1 ? origins[0] : origins,
    credentials: true,
  });

  // Railway inyecta PORT; en local usamos API_PORT o 3001.
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);
  await app.listen(port, "0.0.0.0");
  console.log(`API listening on port ${port} (allowed origins: ${origins.join(", ")})`);
}

bootstrap();
