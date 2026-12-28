import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

const emptyPart = z.object({}).strict().optional();

export const adminUsersQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      q: z.string().trim().max(100).optional(),
      status: z.enum(['active', 'suspended', 'deleted']).optional(),
      verified: z.enum(['true', 'false']).optional(),
      role: z.enum(['user', 'admin', 'owner']).optional(),
      noOffered: z.enum(['true', 'false']).optional(),
      minCredits: z.coerce.number().int().min(0).optional(),
      maxCredits: z.coerce.number().int().min(0).optional(),
      sort: z.string().trim().max(40).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      cursor: z.string().max(128).optional(),
    })
    .strict(),
  params: emptyPart,
});

export const adminUserIdParamSchema = z.object({
  body: emptyPart,
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Date must be a real calendar date in YYYY-MM-DD format');

function refineDateRange(value, ctx) {
  if (Boolean(value.from) !== Boolean(value.to)) {
    ctx.addIssue({ code: 'custom', message: 'Both from and to dates are required together' });
  }
  if (value.range === 'custom' && (!value.from || !value.to)) {
    ctx.addIssue({ code: 'custom', message: 'Custom range requires from and to dates' });
  }
  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({ code: 'custom', message: 'from must be on or before to' });
  }
}

const revenueQuery = z.object({
  range: z.enum(['today', '7d', '30d', 'this-month', 'last-month', 'this-year', 'custom']).default('30d'),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
}).strict().superRefine(refineDateRange);

export const adminRevenueQuerySchema = z.object({ body: emptyPart, query: revenueQuery, params: emptyPart });

export const adminPaymentsQuerySchema = z.object({
  body: emptyPart,
  query: z.object({
    q: z.string().trim().max(120).optional(),
    status: z.enum(['ALL', 'CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'PAID', 'SUCCESSFUL', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED']).default('ALL'),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }).strict().superRefine(refineDateRange),
  params: emptyPart,
});

export const adminPaymentDetailSchema = z.object({
  body: emptyPart,
  query: emptyPart,
  params: z.object({ paymentId: objectIdSchema }).strict(),
});

export const adminUserPaymentsQuerySchema = z.object({
  body: emptyPart,
  query: z.object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }).strict(),
  params: z.object({ userId: objectIdSchema }).strict(),
});

export const adminUserLedgerQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      type: z.enum(['SIGNUP_BONUS', 'PURCHASE', 'PAYMENT_REFUND', 'HOLD', 'RELEASE_OUT', 'RELEASE_IN', 'REFUND', 'ADJUSTMENT']).optional(),
      cursor: z.string().max(128).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .strict(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const adminLedgerQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      type: z.enum(['SIGNUP_BONUS', 'PURCHASE', 'PAYMENT_REFUND', 'HOLD', 'RELEASE_OUT', 'RELEASE_IN', 'REFUND', 'ADJUSTMENT']).optional(),
      userId: objectIdSchema.optional(),
      from: z.string().max(40).optional(),
      to: z.string().max(40).optional(),
      cursor: z.string().max(128).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .strict(),
  params: emptyPart,
});

export const adminSkillsQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      status: z.enum(['approved', 'pending']).optional(),
      q: z.string().trim().max(80).optional(),
      category: z.string().trim().max(40).optional(),
    })
    .strict(),
  params: emptyPart,
});

export const updateAdminSkillSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(60).optional(),
      category: z.string().trim().min(2).max(40).optional(),
      aliases: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
      status: z.enum(['approved', 'pending']).optional(),
    })
    .strict(),
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

export const mergeAdminSkillsSchema = z.object({
  body: z.object({ intoId: objectIdSchema }).strict(),
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

export const adminSessionsQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      status: z
        .enum(['requested', 'scheduled', 'in_progress', 'completed', 'disputed', 'settled', 'declined', 'expired', 'cancelled'])
        .optional(),
      cursor: z.string().max(128).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
    })
    .strict(),
  params: emptyPart,
});

export const adminAuditLogsQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      kind: z.enum(['admin', 'security']).optional(),
      action: z.string().trim().max(60).optional(),
      from: z.string().max(40).optional(),
      to: z.string().max(40).optional(),
      cursor: z.string().max(128).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
    })
    .strict(),
  params: emptyPart,
});

export const adminReportsQuerySchema = z.object({
  body: emptyPart,
  query: z
    .object({
      status: z.enum(['open', 'resolved', 'dismissed']).optional(),
    })
    .strict(),
  params: emptyPart,
});

export const resolveReportSchema = z.object({
  body: z
    .object({
      status: z.enum(['resolved', 'dismissed']).default('resolved'),
      reason: z.string().trim().min(5).max(500),
    })
    .strict(),
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

export const reasonBodyWithUserIdSchema = z.object({
  body: z.object({ reason: z.string().trim().min(5).max(500) }).strict(),
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

export const suspendUserSchema = reasonBodyWithUserIdSchema;

export const resolveDisputeSchema = z.object({
  body: z
    .object({
      outcome: z.enum(['refund', 'pay_teacher', 'split']),
      reason: z.string().trim().min(5).max(500),
    })
    .strict(),
  query: emptyPart,
  params: z.object({ id: objectIdSchema }).strict(),
});

export const adjustWalletSchema = z.object({
  body: z
    .object({
      amountMin: z.number().int().positive().max(10000),
      direction: z.enum(['add', 'remove']),
      reason: z.string().trim().min(5).max(500),
    })
    .strict(),
  query: emptyPart,
  params: z.object({ userId: objectIdSchema }).strict(),
});
