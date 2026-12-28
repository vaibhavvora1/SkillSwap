import * as supportService from './support.service.js';

export async function create(req, res) {
  const ticket = await supportService.createTicket({
    userId: req.user?.id,
    ...req.body,
  });
  res.status(201).json({ success: true, data: { ticket } });
}
