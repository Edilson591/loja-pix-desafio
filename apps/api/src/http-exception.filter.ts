import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;
    const details = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
    const message = typeof payload === 'string' ? payload : details.message ?? (status === 503 ? 'Serviço indisponível' : STATUS_CODES[status]);
    this.logger.error(JSON.stringify({ statusCode: status, method: request.method, orderId: request.params?.id, error: STATUS_CODES[status] }));
    response.status(status).json({ ...details, statusCode: status, error: details.error ?? STATUS_CODES[status], message });
  }
}
