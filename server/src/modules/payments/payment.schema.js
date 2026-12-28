import { z } from 'zod';

const empty = z.object({}).strict().optional();

export const createOrderSchema = z.object({
  body: z.object({ packageId: z.string().trim().min(1).max(40) }).strict(),
  query: empty,
  params: empty,
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    razorpay_order_id: z.string().min(1).max(100),
    razorpay_payment_id: z.string().min(1).max(100),
    razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i),
  }).strict(),
  query: empty,
  params: empty,
});

export const paymentStatusSchema = z.object({
  body: empty,
  query: empty,
  params: z.object({ orderId: z.string().uuid() }).strict(),
});

export const paginationSchema = z.object({
  body: empty,
  query: z.object({
    page: z.coerce.number().int().min(1).max(100000).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  }).strict(),
  params: empty,
});
