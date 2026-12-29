import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import express, { NextFunction, Request, Response } from 'express';
import { PAYMENT_GATEWAY, PaymentGateway } from './payments/payment-gateway';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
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
  app.enableShutdownHooks();
  await app.listen(3000);
}

void bootstrap();
