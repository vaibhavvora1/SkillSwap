import { AppError } from '../../utils/AppError.js';
import * as paymentService from './payment.service.js';

function getIdempotencyKey(req) {
  const value = req.get('Idempotency-Key');
  if (typeof value !== 'string' || value.length < 16 || value.length > 128 || !/^[\w.:~-]+$/.test(value)) {
    throw new AppError('VALIDATION_ERROR', 400, [{ path: 'headers.idempotency-key', message: 'A 16–128 character idempotency key is required' }], 'Invalid idempotency key');
  }
  return value;
}

export async function createOrder(req, res) {
  const result = await paymentService.createOrder({
    userId: req.user.id,
    packageId: req.body.packageId,
    idempotencyKey: getIdempotencyKey(req),
  });
  res.status(201).json({ success: true, data: result });
}

export async function verify(req, res) {
  const result = await paymentService.verifyCheckout({
    userId: req.user.id,
    orderId: req.body.razorpay_order_id,
    paymentId: req.body.razorpay_payment_id,
    signature: req.body.razorpay_signature,
  });
  res.status(200).json({ success: true, data: result });
}

export async function webhook(req, res) {
  const result = await paymentService.receiveWebhook({
    rawBody: req.body,
    signature: req.get('x-razorpay-signature'),
    eventId: req.get('x-razorpay-event-id'),
  });
  res.status(200).json({ success: true, data: result });
}

export async function history(req, res) {
  const result = await paymentService.getPaymentHistory(req.user.id, req.query);
  res.status(200).json({ success: true, data: result, meta: result.meta });
}

export async function status(req, res) {
  const payment = await paymentService.getPaymentStatus(req.user.id, req.params.orderId);
  res.status(200).json({ success: true, data: { payment } });
}

export async function balance(req, res) {
  const credits = await paymentService.getCreditBalance(req.user.id);
  res.status(200).json({ success: true, data: { credits } });
}

export async function transactions(req, res) {
  const result = await paymentService.getCreditTransactions(req.user.id, req.query);
  res.status(200).json({ success: true, data: result, meta: result.meta });
}

export async function packages(_req, res) {
  res.status(200).json({ success: true, data: { packages: paymentService.listPackages() } });
}
