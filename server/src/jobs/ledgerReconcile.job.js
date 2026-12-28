import { logger } from '../config/logger.js';
import { LedgerEntry } from '../modules/wallet/ledger.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';

export async function runLedgerReconcile() {
  const wallets = await Wallet.find({}).lean();
  const agg = await LedgerEntry.aggregate([
    {
      $group: {
        _id: { walletId: '$walletId', direction: '$direction' },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const byWallet = new Map();
  for (const row of agg) {
    const id = String(row._id.walletId);
    const cur = byWallet.get(id) || { credit: 0, debit: 0 };
    if (row._id.direction === 'credit') cur.credit += row.total;
    if (row._id.direction === 'debit') cur.debit += row.total;
    byWallet.set(id, cur);
  }

  let driftCount = 0;
  for (const w of wallets) {
    const sums = byWallet.get(String(w._id)) || { credit: 0, debit: 0 };
    const expected = sums.credit - sums.debit;
    if (w.balance !== expected) {
      driftCount += 1;
      logger.error(
        { walletId: String(w._id), balance: w.balance, expected },
        'Ledger reconciliation drift detected',
      );
    }
  }

  return { checked: wallets.length, driftCount };
}
