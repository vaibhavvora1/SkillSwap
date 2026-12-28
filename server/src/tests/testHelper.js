import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../app.js';
import { env } from '../config/env.js';
import { User } from '../modules/users/user.model.js';
import { generateOpaqueToken, hashToken } from '../utils/tokens.js';

mongoose.set('sanitizeFilter', true);

let replSet = null;

export async function startTestDB() {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ launchTimeout: 120000 }],
  });
  const uri = replSet.getUri('skillswap_test');
  const dbName = new URL(uri).pathname.replace(/^\//, '').split('?')[0];
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to run tests on non-test database: "${dbName}"`);
  }
  await mongoose.connect(uri);
  return uri;
}

export async function stopTestDB() {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

export async function clearTestDB() {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function createAuthedAgent({ name = 'Test User', email, password = 'StrongPassword!99' }) {
  const agent = request.agent(app);
  const csrfRes = await agent.get('/api/auth/csrf');
  const csrfToken = csrfRes.body.data.csrfToken;

  const regRes = await agent
    .post('/api/auth/register')
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', csrfToken)
    .send({ name, email, password });

  return { agent, csrfToken, regRes, user: regRes.body?.data?.user };
}

export async function createVerifiedAgent(opts) {
  const ctx = await createAuthedAgent(opts);
  const rawToken = generateOpaqueToken(32);
  await User.updateOne(
    { _id: ctx.user.id },
    {
      $set: {
        verifyTokenHash: hashToken(rawToken),
        verifyTokenExp: new Date(Date.now() + 60 * 60 * 1000),
      },
    },
  );

  const verifyRes = await ctx.agent
    .post('/api/auth/verify-email')
    .set('Origin', env.CLIENT_URL)
    .set('X-CSRF-Token', ctx.csrfToken)
    .send({ token: rawToken });

  return { ...ctx, verifyRes };
}
