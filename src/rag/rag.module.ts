import { Module } from '@nestjs/common';
import { ChromaModule } from '../chroma/chroma.module.js';
import { ChatMemoryService } from './chat-memory.service.js';
import { RagController } from './rag.controller.js';
import { RagService } from './rag.service.js';
import { RagTools } from './rag.tools.js';

@Module({
  imports: [ChromaModule],
  controllers: [RagController],
  providers: [RagService, RagTools, ChatMemoryService],
})
export class RagModule {}
