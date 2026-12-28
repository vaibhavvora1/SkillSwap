import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { withTransaction } from '../utils/withTransaction.js';
import { Profile } from '../modules/users/profile.model.js';
import { User } from '../modules/users/user.model.js';
import { Wallet } from '../modules/wallet/wallet.model.js';

const rl = readline.createInterface({ input, output });

try {
  const name = (await rl.question('Admin full name: ')).trim();
  const email = (await rl.question('Admin email: ')).trim().toLowerCase();
  const password = await rl.question('Admin password (min 12 chars): ');

  if (!name || !email || password.length < 12) {
    throw new Error('Name, email, and a password of at least 12 characters are required.');
  }

  await mongoose.connect(env.MONGODB_URI);

  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing) {
    throw new Error(`A user with email ${email} already exists.`);
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_COST);

  await withTransaction(async (session) => {
    const [created] = await User.create(
      [
        {
          name,
          email,
          passwordHash,
          role: 'admin',
          status: 'active',
          emailVerified: true,
          emailVerifiedAt: new Date(),
        },
      ],
      { session },
    );
    await Profile.create([{ userId: created._id }], { session });
    await Wallet.create([{ userId: created._id, balance: 0, held: 0 }], { session });
  });

  logger.info({ email }, 'Admin account created successfully.');
} finally {
  rl.close();
  await mongoose.disconnect().catch(() => {});
}
