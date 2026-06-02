export interface ChargeRequest {
  creditCardNumber: string;
  amountCents: number;
  description: string;
}

export interface ChargeResult {
  paymentId: string;
}

export interface PaymentClient {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

export class PaymentDeclined extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'PaymentDeclined';
  }
}

/**
 * Stand-in for an external payment provider. Approves any charge except a sentinel card number,
 * which is declined so the failure/compensation path can be exercised.
 */
export class MockPaymentClient implements PaymentClient {
  static readonly DECLINED_CARD = '4000000000000002';

  private counter = 0;

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    if (request.amountCents <= 0) {
      throw new PaymentDeclined('Amount must be positive');
    }
    if (request.creditCardNumber === MockPaymentClient.DECLINED_CARD) {
      throw new PaymentDeclined('Card was declined');
    }
    this.counter += 1;
    return { paymentId: `mock_pay_${this.counter}_${request.amountCents}` };
  }
}
