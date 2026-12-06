import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function createConfiguredApp(): Promise<{
  expressApp: Express;
  listenPort: number;
}> {
  const expressApp = express();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
  );

  // Assumes 1 trusted reverse proxy hop (Vercel edge / Nginx); adjust if multi-hop
  expressApp.set('trust proxy', 1);
  if (process.env.VERCEL !== '1') {
    app.enableShutdownHooks();
  }

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const rawCors = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const origins = rawCors
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (origins.includes('*')) {
    throw new Error(
      'SECURITY: Wildcard CORS_ORIGIN=* is prohibited with credentialed cookies',
    );
  }
  app.enableCors({
    origin: origins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  if (
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_SWAGGER === 'true'
  ) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Eurogrip Udaan API')
      .setDescription(
        'Student competition prototype API for Mechanic Growth & Advocacy Ecosystem',
      )
      .setVersion('0.1.0')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.init();
  const listenPort = Number(process.env.API_PORT || process.env.PORT || 4000);
  return { expressApp, listenPort };
}

let cachedExpressApp: Express | null = null;
let initPromise: Promise<Express> | null = null;

export default async function handler(req: Request, res: Response) {
  if (!cachedExpressApp) {
    if (!initPromise) {
      initPromise = createConfiguredApp()
        .then(({ expressApp }) => {
          cachedExpressApp = expressApp;
          return expressApp;
        })
        .catch((err) => {
          initPromise = null;
          throw err;
        });
    }
    await initPromise;
  }
  return cachedExpressApp!(req, res);
}

if (process.env.VERCEL !== '1') {
  createConfiguredApp()
    .then(({ expressApp, listenPort }) => {
      expressApp.listen(listenPort);
    })
    .catch((err) => {
      console.error('Failed to start Eurogrip Udaan API:', err);
      process.exit(1);
    });
}
