import { Module } from '@nestjs/common';
import { chromaProvider } from './chroma.provider';

@Module({
    providers: [chromaProvider],
    exports: [chromaProvider]
})
export class ChromaModule {}
