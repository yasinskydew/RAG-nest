import { z } from 'zod';

export const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    CHROMA_HOST: z.string().default('localhost'),
    CHROMA_PORT: z.coerce.number().int().positive().default(8000),
    GEMINI_API_KEY: z.string().min(1).optional(),
    CHAT_MODEL_API_KEY: z.string().min(1).optional(),
    CHAT_MODEL: z.string().min(1).default('gemini-2.0-flash'),
    CHAT_MODEL_PROVIDER: z.string().min(1).default('google_genai'),
  })
  .superRefine((env, ctx) => {
    if (!env.CHAT_MODEL_API_KEY && !env.GEMINI_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        message: 'Set CHAT_MODEL_API_KEY or GEMINI_API_KEY',
        path: ['CHAT_MODEL_API_KEY'],
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export const validateEnv = (config: Record<string, unknown>): AppEnv =>
  envSchema.parse(config);

export const resolveGeminiApiKey = (env: {
  CHAT_MODEL_API_KEY?: string;
  GEMINI_API_KEY?: string;
}): string => env.CHAT_MODEL_API_KEY ?? env.GEMINI_API_KEY!;
