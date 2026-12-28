import * as reportService from './report.service.js';

export async function create(req, res) {
  const report = await reportService.createReport(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: { report } });
}
