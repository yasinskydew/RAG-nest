import { ConfigService } from '@nestjs/config';
import { ChromaClient, type Collection } from 'chromadb';
import {
  CHROMA_CLIENT,
  CHROMA_COLLECTION,
  COLLECTION_NAME,
} from './chroma.constants.js';

export const chromaClientProvider = {
  provide: CHROMA_CLIENT,
  inject: [ConfigService],
  useFactory: async (config: ConfigService): Promise<ChromaClient> => {
    const client = new ChromaClient({
      host: config.get<string>('CHROMA_HOST', 'localhost'),
      port: Number(config.get<string | number>('CHROMA_PORT', 8000)),
    });

    await client.heartbeat();
    return client;
  },
};

export const chromaCollectionProvider = {
  provide: CHROMA_COLLECTION,
  inject: [CHROMA_CLIENT],
  useFactory: async (client: ChromaClient): Promise<Collection> => {
    return client.getOrCreateCollection({
      name: COLLECTION_NAME,
    });
  },
};
