import { z } from 'zod';

export const skillRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  level: z.string().optional(),
  note: z.string().optional(),
});

export const userRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(['user', 'admin', 'owner']),
  status: z.enum(['active', 'suspended', 'deleted']),
  emailVerified: z.boolean(),
  createdAt: z.string(),
  lastActiveAt: z.string(),
  wallet: z.object({
    balance: z.number().int(),
    held: z.number().int(),
    available: z.number().int(),
  }),
  skills: z.object({
    offered: z.array(skillRefSchema),
    wanted: z.array(skillRefSchema),
  }),
  stats: z.object({
    ratingAvg: z.number(),
    ratingCount: z.number().int(),
    sessionsTaught: z.number().int(),
    sessionsLearned: z.number().int(),
  }),
});

export const usersListResponseSchema = z.object({
  items: z.array(userRowSchema),
  nextCursor: z.string().nullable().optional(),
  total: z.number().int().optional(),
});

export const adminStatsResponseSchema = z.object({
  totalUsers: z.number().int(),
  newThisWeek: z.number().int(),
  verifiedPct: z.number(),
  activeLast7Days: z.number().int(),
  creditsInCirculation: z.number().int(),
  creditsInEscrow: z.number().int(),
  sessionsThisWeek: z.number().int(),
  openReports: z.number().int(),
  openDisputes: z.number().int(),
  signupsSeries: z.array(z.object({ label: z.string(), value: z.number() })),
  creditsSeries: z.array(
    z.object({ label: z.string(), earned: z.number(), spent: z.number() }),
  ),
  sessionsByStatus: z.array(z.object({ status: z.string(), count: z.number().int() })),
  attention: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      title: z.string(),
      detail: z.string(),
      to: z.string(),
    }),
  ),
});

export const ledgerEntrySchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string().optional(),
  sessionId: z.string().nullable().optional(),
  type: z.enum(['SIGNUP_BONUS', 'HOLD', 'RELEASE_OUT', 'RELEASE_IN', 'REFUND', 'ADJUSTMENT']),
  amount: z.number().int(),
  direction: z.enum(['credit', 'debit', 'hold', 'unhold']),
  reason: z.string().optional(),
  createdAt: z.string(),
});

export const ledgerListResponseSchema = z.object({
  items: z.array(ledgerEntrySchema),
  nextCursor: z.string().nullable().optional(),
});

export const skillItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  aliases: z.array(z.string()),
  status: z.enum(['approved', 'pending']),
  offeringCount: z.number().int(),
  wantingCount: z.number().int(),
});

export const sessionItemSchema = z.object({
  id: z.string(),
  teacherId: z.string(),
  teacherName: z.string(),
  learnerId: z.string(),
  learnerName: z.string(),
  skillName: z.string(),
  startsAt: z.string(),
  durationMin: z.number().int(),
  creditMin: z.number().int(),
  status: z.string(),
  confirmations: z
    .object({
      teacher: z.boolean().optional(),
      learner: z.boolean().optional(),
    })
    .optional(),
  disputeNote: z.string().optional(),
});

export const reportItemSchema = z.object({
  id: z.string(),
  reporterId: z.string(),
  reporterName: z.string(),
  targetUserId: z.string(),
  targetUserName: z.string(),
  sessionId: z.string().nullable().optional(),
  reason: z.string(),
  details: z.string().optional(),
  status: z.enum(['open', 'resolved', 'dismissed']),
  createdAt: z.string(),
});

export const auditLogItemSchema = z.object({
  id: z.string(),
  kind: z.enum(['admin', 'security']),
  action: z.string(),
  actorName: z.string().optional(),
  targetType: z.string().optional(),
  targetId: z.string().optional(),
  reason: z.string().optional(),
  ip: z.string().optional(),
  createdAt: z.string(),
});

export const settingsResponseSchema = z.object({
  signupBonusMinutes: z.number().int(),
  dailyEarnCapMinutes: z.number().int(),
  sessionDurations: z.array(z.number().int()),
  autoCompleteHours: z.number().int(),
});

/* ── Form validation schemas (React Hook Form + Zod) ── */
export const reasonFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters.')
    .max(500, 'Reason must be 500 characters or less.'),
});

export const adjustCreditsFormSchema = z.object({
  amountMin: z.coerce
    .number({ invalid_type_error: 'Enter a valid number of minutes.' })
    .int('Must be a whole number of minutes.')
    .min(1, 'Amount must be at least 1 minute.')
    .max(10000, 'Amount cannot exceed 10,000 minutes.'),
  direction: z.enum(['add', 'remove']),
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters.')
    .max(500, 'Reason must be 500 characters or less.'),
  confirmEmail: z.string().trim().optional(),
});

export const resolveDisputeFormSchema = z.object({
  outcome: z.enum(['refund', 'pay_teacher', 'split']),
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters.')
    .max(500, 'Reason must be 500 characters or less.'),
});

export const editSkillFormSchema = z.object({
  name: z.string().trim().min(2, 'Skill name is required.').max(80),
  category: z.string().trim().min(2, 'Category is required.').max(60),
  aliasesText: z.string().max(300),
  status: z.enum(['approved', 'pending']),
});
