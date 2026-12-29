import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { PAYMENT_GATEWAY, PaymentGateway } from './payments/payment-gateway';
import { HttpExceptionFilter } from './http-exception.filter';
import { SwaggerModule } from '@nestjs/swagger';
import { createOpenApi } from './openapi';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(helmet());
  app.enableCors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173', methods: ['GET', 'POST', 'OPTIONS'] });
  app.use(rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (request) => request.method !== 'POST' || !/^\/api\/v1\/orders(?:\/[^/]+\/(?:payment-attempts|cancel))?\/?$/.test(request.path),
    handler: (_request, response) => response.status(429).json({ statusCode: 429, error: 'Too Many Requests', message: 'Limite de requisições excedido' }),
  }));
  const gateway = app.get<PaymentGateway>(PAYMENT_GATEWAY);
  app.use('/api/v1/webhooks/payment', express.raw({ type: 'application/json', limit: '100kb' }),
    (request: Request & { rawBody?: Buffer }, response: Response, next: NextFunction) => {
      if (request.method !== 'POST') return next();
      if (!Buffer.isBuffer(request.body) || !gateway.verifyWebhookSignature(request.body, request.headers)) {
        return response.status(401).json({ statusCode: 401, error: 'Unauthorized', message: 'Assinatura inválida' });
      }
      request.rawBody = request.body;
      try {
        request.body = JSON.parse(request.rawBody.toString('utf8')) as unknown;
      } catch {
        return response.status(400).json({ statusCode: 400, error: 'Bad Request', message: 'JSON inválido' });
      }
      return next();
    });
  app.use(express.json({ limit: '100kb' }));
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  SwaggerModule.setup('api/v1/docs', app, createOpenApi(app), { jsonDocumentUrl: 'api/v1/docs-json', customSiteTitle: 'Loja Pix — API' });
  app.enableShutdownHooks();
  const port = process.env.NODE_ENV === 'test' ? Number(process.env.TEST_API_PORT ?? 3000) : 3000;
  await app.listen(port);
}

void bootstrap();
