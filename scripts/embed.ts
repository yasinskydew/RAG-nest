import path from 'node:path';
import { ChromaClient } from 'chromadb';
import { loadStemmedDataBank } from '../src/rag/data-bank.util.js';
import { COLLECTION_NAME } from '../src/chroma/chroma.constants.js';

const setToChroma = async (
  chunks: ReturnType<typeof loadStemmedDataBank>,
) => {
  const client = new ChromaClient({
    host: 'localhost',
    port: 8000,
  });

  await client.heartbeat();

  try {
    await client.deleteCollection({ name: COLLECTION_NAME });
  } catch {
    // collection may not exist yet
  }

  const collection = await client.getOrCreateCollection({
    name: COLLECTION_NAME,
  });

  await collection.upsert({
    ids: chunks.map((chunk) => chunk.id),
    documents: chunks.map((chunk) => chunk.text),
    metadatas: chunks.map((chunk) => chunk.metadata),
  });

  return collection.count();
};

export const embed = async () => {
  const dataBankRoot = path.resolve(import.meta.dirname, '../data/12factor');
  const stemmedChunks = loadStemmedDataBank(dataBankRoot);
  const count = await setToChroma(stemmedChunks);

  console.log(
    `Upserted ${stemmedChunks.length} stemmed chunks into "${COLLECTION_NAME}" (collection count=${count})`,
  );

  return stemmedChunks;
};

await embed();
