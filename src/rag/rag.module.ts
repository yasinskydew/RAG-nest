import { Module } from '@nestjs/common';
import { ChromaModule } from '../chroma/chroma.module.js';
import { RagController } from './rag.controller.js';
import { RagService } from './rag.service.js';

@Module({
  imports: [ChromaModule],
  controllers: [RagController],
  providers: [RagService],
})
export class RagModule {}
