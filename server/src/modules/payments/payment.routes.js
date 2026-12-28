import express, { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { paymentsLimiter, webhookLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './payment.controller.js';
import { createOrderSchema, paginationSchema, paymentStatusSchema, verifyPaymentSchema } from './payment.schema.js';

export const paymentWebhookRoutes = Router();
paymentWebhookRoutes.post('/', webhookLimiter, express.raw({ type: 'application/json', limit: '100kb' }), controller.webhook);

export const paymentRoutes = Router();
paymentRoutes.get('/packages', controller.packages);
paymentRoutes.use(requireAuth);
paymentRoutes.post('/create-order', paymentsLimiter, validate(createOrderSchema), controller.createOrder);
paymentRoutes.post('/verify', paymentsLimiter, validate(verifyPaymentSchema), controller.verify);
paymentRoutes.get('/history', validate(paginationSchema), controller.history);
paymentRoutes.get('/:orderId/status', validate(paymentStatusSchema), controller.status);

export const creditRoutes = Router();
creditRoutes.use(requireAuth);
creditRoutes.get('/balance', controller.balance);
creditRoutes.get('/transactions', validate(paginationSchema), controller.transactions);
