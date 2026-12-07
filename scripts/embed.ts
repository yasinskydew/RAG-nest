import path from 'node:path';
import { ChromaClient } from 'chromadb';
import {
  loadStemmedCorpus,
} from '../src/rag/corpus.util.js';
import { COLLECTION_NAME } from '../src/chroma/chroma.constants.js';

const setToChroma = async (
  chunks: ReturnType<typeof loadStemmedCorpus>,
) => {
  const client = new ChromaClient({
    host: 'localhost',
    port: 8000,
  });

  await client.heartbeat();

  const collection = await client.getOrCreateCollection({
    name: COLLECTION_NAME,
  });

  await collection.delete({});
  await collection.upsert({
    ids: chunks.map((chunk) => chunk.id),
    documents: chunks.map((chunk) => chunk.text),
    metadatas: chunks.map((chunk) => chunk.metadata),
  });

  return collection.count();
};

export const embed = async () => {
  const dataFolder = path.resolve(import.meta.dirname, '../data/12factor/en');
  const stemmedChunks = loadStemmedCorpus(dataFolder);
  const count = await setToChroma(stemmedChunks);

  console.log(
    `Upserted ${stemmedChunks.length} stemmed chunks into "${COLLECTION_NAME}" (collection count=${count})`,
  );

  return stemmedChunks;
};

await embed();
