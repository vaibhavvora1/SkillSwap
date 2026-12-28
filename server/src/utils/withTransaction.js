import mongoose from 'mongoose';
import { registrationStep } from './registrationTrace.js';

export async function withTransaction(fn, trace = () => {}) {
  const session = await registrationStep(trace, 'database_session_start', () => mongoose.startSession());
  try {
    let result;
    await registrationStep(trace, 'database_transaction', () =>
      session.withTransaction(async () => {
        result = await fn(session);
      }),
    );
    return result;
  } finally {
    await registrationStep(trace, 'database_session_end', () => session.endSession());
  }
}
