import { Controller, Param, Post } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('orders/:id/payment-attempts')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  create(@Param('id') id: string) {
    return this.payments.create(id);
  }
}
