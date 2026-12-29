import { Body, Controller, Headers, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { PAYMENT_GATEWAY, PaymentGateway } from './payment-gateway';
import { PaymentsService } from './payments.service';

@Controller('webhooks/payment')
export class WebhookController {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway, private readonly payments: PaymentsService) {}

  @Post()
  @HttpCode(200)
  async receive(@Body() payload: unknown, @Headers() headers: Record<string, string | string[] | undefined>, @Req() request: { rawBody?: Buffer }) {
    const event = this.gateway.parseWebhook(payload, headers, request.rawBody);
    await this.payments.acceptWebhook(event);
    return { received: true };
  }
}
