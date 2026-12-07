import { z } from 'zod';

export const askRagSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  threadId: z.string().trim().min(1).max(128).optional(),
  nResults: z.number().int().min(1).max(10).optional().default(3),
});

export type AskRagDto = z.infer<typeof askRagSchema>;
