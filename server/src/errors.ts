export class DomainError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
  }
}

export class CustomerNotFoundError extends DomainError {
  constructor(customerId: string) {
    super(404, 'CUSTOMER_NOT_FOUND', `Customer ${customerId} does not exist`);
  }
}

export class ProductNotFoundError extends DomainError {
  constructor(productIds: string[]) {
    super(404, 'PRODUCT_NOT_FOUND', `Unknown product(s): ${productIds.join(', ')}`);
  }
}

export class NoFulfillableWarehouseError extends DomainError {
  constructor() {
    super(409, 'NO_FULFILLABLE_WAREHOUSE', 'No single warehouse can fulfill all requested items');
  }
}

export class PaymentDeclinedError extends DomainError {
  constructor(reason: string) {
    super(402, 'PAYMENT_DECLINED', reason);
  }
}
