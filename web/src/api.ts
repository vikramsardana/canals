import axios from 'axios';

export interface Customer {
  id: string;
  name: string;
  email: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
}

export interface Warehouse {
  id: string;
  name: string;
}

export interface Catalog {
  customers: Customer[];
  products: Product[];
  warehouses: Warehouse[];
}

export interface ShippingAddress {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export interface CreateOrderRequest {
  customerId: string;
  shippingAddress: ShippingAddress;
  items: OrderItemInput[];
  creditCardNumber: string;
}

export interface Order {
  id: string;
  status: string;
  totalCents: number;
  paymentId: string | null;
  createdAt: string;
  customer: { id: string; name: string };
  warehouse: { id: string; name: string };
  shippingAddress: ShippingAddress & { latitude: number; longitude: number };
  items: { productId: string; name: string; quantity: number; unitPriceCents: number }[];
}

export interface ApiError {
  code: string;
  message: string;
}

const client = axios.create({
  headers: { 'Content-Type': 'application/json' },
});

function toError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const apiError = (error.response?.data as { error?: ApiError } | undefined)?.error;
    return new Error(apiError?.message ?? error.message);
  }
  return new Error('Request failed');
}

export async function fetchCatalog(): Promise<Catalog> {
  try {
    const { data } = await client.get<Catalog>('/catalog');
    return data;
  } catch (error) {
    throw toError(error);
  }
}

export async function createOrder(request: CreateOrderRequest): Promise<Order> {
  try {
    const { data } = await client.post<Order>('/orders', request);
    return data;
  } catch (error) {
    throw toError(error);
  }
}
