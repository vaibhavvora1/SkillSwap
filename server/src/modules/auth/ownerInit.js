import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { withTransaction } from '../../utils/withTransaction.js';
import { Profile } from '../users/profile.model.js';
import { User } from '../users/user.model.js';
import { Wallet } from '../wallet/wallet.model.js';

export async function ensureOwnerAccount() {
  if (!env.OWNER_EMAIL || !env.OWNER_PASSWORD) {
    return { created: false, reason: 'OWNER_EMAIL or OWNER_PASSWORD not configured' };
  }

  const existingOwner = await User.findOne({ role: 'owner' }).select('_id email').lean();
  if (existingOwner) {
    return { created: false, reason: 'owner_exists', id: String(existingOwner._id) };
  }

  const existingEmail = await User.findOne({ email: env.OWNER_EMAIL }).select('_id role').lean();
  if (existingEmail) {
    logger.warn(
      { userId: String(existingEmail._id) },
      'OWNER_EMAIL already belongs to an existing account; skipping owner creation',
    );
    return { created: false, reason: 'email_in_use' };
  }

  const passwordHash = await bcrypt.hash(env.OWNER_PASSWORD, env.BCRYPT_COST);

  const created = await withTransaction(async (session) => {
    const [owner] = await User.create(
      [
        {
          name: env.OWNER_NAME,
          email: env.OWNER_EMAIL,
          passwordHash,
          role: 'owner',
          status: 'active',
          emailVerified: true,
          emailVerifiedAt: new Date(),
        },
      ],
      { session },
    );

    await Profile.create([{ userId: owner._id }], { session });
    await Wallet.create([{ userId: owner._id, balance: 0, held: 0 }], { session });
    return owner;
  });

  logger.info({ id: String(created._id), role: 'owner' }, 'Initialized permanent Owner account');
  return { created: true, id: String(created._id) };
}
