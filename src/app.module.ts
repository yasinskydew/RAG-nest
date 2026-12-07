import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ChromaModule } from './chroma/chroma.module';
import { RagModule } from './rag/rag.module.js';

@Module({
  imports: [ChromaModule, RagModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
