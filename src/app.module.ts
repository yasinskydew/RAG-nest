import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from '@nestjs/ai';
import { google } from '@ai-sdk/google';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ChromaModule } from './chroma/chroma.module.js';
import { RagModule } from './rag/rag.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AiModule.forRoot({
      isGlobal: true,
      models: {
        default: google('gemini-2.0-flash'),
      },
      defaults: {
        timeout: '30s',
        retry: { attempts: 2 },
      },
    }),
    ChromaModule,
    RagModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
