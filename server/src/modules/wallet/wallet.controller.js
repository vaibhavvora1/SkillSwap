import * as walletService from './wallet.service.js';

export async function getMyWallet(req, res) {
  const wallet = await walletService.getMyWallet(req.user.id);
  res.status(200).json({ success: true, data: { wallet } });
}

export async function getMyLedger(req, res) {
  const { entries, meta } = await walletService.getMyLedger(req.user.id, req.query);
  res.status(200).json({ success: true, data: { entries }, meta });
}
