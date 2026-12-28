import { z } from 'zod';
import { objectIdSchema } from '../../middleware/validate.js';

export const conversationIdParamSchema = z.object({
  body: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const sendMessageSchema = z.object({
  body: z
    .object({
      text: z.string().trim().min(1, 'Message cannot be empty').max(2000, 'Message too long'),
      clientMessageId: z.string().trim().min(1).max(100).optional(),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({ id: objectIdSchema }).strict(),
});

export const socketJoinSchema = z
  .object({
    conversationId: objectIdSchema,
  })
  .strict();

export const socketTypingSchema = z
  .object({
    conversationId: objectIdSchema,
    isTyping: z.boolean(),
  })
  .strict();

export const socketMessageSchema = z
  .object({
    conversationId: objectIdSchema,
    text: z.string().trim().min(1).max(2000),
    clientMessageId: z.string().trim().min(1).max(100).optional(),
    clientId: z.string().max(100).optional(),
  })
  .passthrough(); // Allows ignoring spoofed fields like senderId while validating core fields
