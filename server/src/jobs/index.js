import cron from 'node-cron';
import { env } from '../config/env.js';
import { runAutoComplete } from './autoComplete.job.js';
import { runExpireRequests } from './expireRequests.job.js';
import { runLedgerReconcile } from './ledgerReconcile.job.js';
import { runSessionReminders } from './sessionReminders.job.js';

const tasks = [];

export function startJobs() {
  if (env.NODE_ENV === 'test' || tasks.length > 0) return;
  tasks.push(cron.schedule('*/15 * * * *', () => void runExpireRequests()));
  tasks.push(cron.schedule('*/15 * * * *', () => void runAutoComplete()));
  tasks.push(cron.schedule('*/30 * * * *', () => void runSessionReminders()));
  tasks.push(cron.schedule('0 2 * * *', () => void runLedgerReconcile()));
}

export function stopJobs() {
  while (tasks.length > 0) {
    tasks.pop()?.stop();
  }
}
