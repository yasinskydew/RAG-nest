import { ChromaClient } from 'chromadb';

export const chromaProvider = {
  provide: 'CHROMA_CONNECTION',
  useFactory: async () => {
    try {
      const client = new ChromaClient({
        host: 'localhost',
        port: 8000,
      });
      client.heartbeat()

      return client;
    } catch (err) {
      throw err;
    }
  },
};
