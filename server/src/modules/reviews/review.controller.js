import * as reviewService from './review.service.js';

export async function createForSession(req, res) {
  const review = await reviewService.createReview(
    req.validated.params.id,
    req.user.id,
    req.validated.body,
  );
  res.status(201).json({ success: true, data: { review } });
}

export async function listForSession(req, res) {
  const reviews = await reviewService.listSessionReviews(req.validated.params.id, req.user.id);
  res.status(200).json({ success: true, data: { reviews } });
}

export async function listForProfile(req, res) {
  const reviews = await reviewService.listProfileReviews(req.validated.params.id);
  res.status(200).json({ success: true, data: { reviews } });
}
