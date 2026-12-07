import { Module } from '@nestjs/common';
import {
  chromaClientProvider,
  chromaCollectionProvider,
} from './chroma.provider.js';
import { CHROMA_CLIENT, CHROMA_COLLECTION } from './chroma.constants.js';

@Module({
  providers: [chromaClientProvider, chromaCollectionProvider],
  exports: [CHROMA_CLIENT, CHROMA_COLLECTION],
})
export class ChromaModule {}
