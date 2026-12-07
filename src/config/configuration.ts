import type { ConfigType } from '@nestjs/config';
import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port: Number(process.env.PORT ?? 3000),
}));

export const chromaConfig = registerAs('chroma', () => ({
  host: process.env.CHROMA_HOST ?? 'localhost',
  port: Number(process.env.CHROMA_PORT ?? 8000),
}));

export const geminiConfig = registerAs('gemini', () => ({
  apiKey: process.env.CHAT_MODEL_API_KEY ?? process.env.GEMINI_API_KEY ?? '',
  model: process.env.CHAT_MODEL ?? 'gemini-2.0-flash',
  provider: process.env.CHAT_MODEL_PROVIDER ?? 'google_genai',
}));

export type AppConfig = ConfigType<typeof appConfig>;
export type ChromaConfig = ConfigType<typeof chromaConfig>;
export type GeminiConfig = ConfigType<typeof geminiConfig>;
