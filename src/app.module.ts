import path from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { AiModule } from '@nestjs/ai';
import { createGoogle } from '@ai-sdk/google';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ChromaModule } from './chroma/chroma.module.js';
import { RagModule } from './rag/rag.module.js';
import {
  appConfig,
  chromaConfig,
  geminiConfig,
} from './config/configuration.js';
import { resolveGeminiApiKey, validateEnv } from './config/env.schema.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        path.resolve(process.cwd(), '.env'),
        path.resolve(import.meta.dirname, '.env'),
      ],
      load: [appConfig, chromaConfig, geminiConfig],
      validate: validateEnv,
    }),
    AiModule.forRootAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const apiKey = resolveGeminiApiKey({
          CHAT_MODEL_API_KEY: config.get<string>('CHAT_MODEL_API_KEY'),
          GEMINI_API_KEY: config.get<string>('GEMINI_API_KEY'),
        });
        const modelId = config.getOrThrow<string>('CHAT_MODEL');
        const google = createGoogle({ apiKey });

        return {
          models: {
            default: google(modelId),
          },
          defaults: {
            timeout: '30s',
            retry: { attempts: 2 },
          },
        };
      },
    }),
    ServeStaticModule.forRoot({
      rootPath: path.resolve(process.cwd(), 'public'),
      serveRoot: '/chat',
      exclude: ['/rag/(.*)'],
    }),
    ChromaModule,
    RagModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
