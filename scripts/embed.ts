import fs from 'node:fs';
import path from 'node:path';
import { ChromaClient } from 'chromadb';
import { stemmer } from 'stemmer';

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 150;
const COLLECTION_NAME = 'twelve_factors';

export type DocumentChunk = {
  id: string;
  text: string;
  metadata: {
    factor: string;
    source: string;
    lang: string;
    chunkIndex: number;
    stemmed: boolean;
  };
};

const chunkText = (
  text: string,
  chunkSize = CHUNK_SIZE,
  overlap = CHUNK_OVERLAP,
): string[] => {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  if (normalized.length <= chunkSize) {
    return [normalized];
  }

  if (overlap >= chunkSize) {
    throw new Error('CHUNK_OVERLAP must be smaller than CHUNK_SIZE');
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const end = Math.min(start + chunkSize, normalized.length);
    chunks.push(normalized.slice(start, end).trim());

    if (end === normalized.length) {
      break;
    }

    start = end - overlap;
  }

  return chunks.filter(Boolean);
};

const parseMarkdownFolder = (folderPath: string): DocumentChunk[] => {
  const files = fs
    .readdirSync(folderPath)
    .filter((file) => file.endsWith('.md'))
    .sort();

  const documents: DocumentChunk[] = [];

  for (const file of files) {
    const source = path.join(folderPath, file);
    const factor = path.basename(file, '.md');
    const content = fs.readFileSync(source, 'utf8');
    const chunks = chunkText(content);

    chunks.forEach((text, chunkIndex) => {
      documents.push({
        id: `${factor}-${chunkIndex}`,
        text,
        metadata: {
          factor,
          source: path.relative(path.resolve(folderPath, '../..'), source),
          lang: 'en',
          chunkIndex,
          stemmed: false,
        },
      });
    });
  }

  return documents;
};

const stemText = (text: string): string =>
  text.replace(/[A-Za-z']+/g, (token) => stemmer(token.toLowerCase()));

const stemChunks = (chunks: DocumentChunk[]): DocumentChunk[] =>
  chunks.map((chunk) => ({
    ...chunk,
    text: stemText(chunk.text),
    metadata: {
      ...chunk.metadata,
      stemmed: true,
    },
  }));

const setToChroma = async (chunks: DocumentChunk[]) => {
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
  const chunks = parseMarkdownFolder(dataFolder);
  const stemmedChunks = stemChunks(chunks);
  const count = await setToChroma(stemmedChunks);

  console.log(
    `Upserted ${stemmedChunks.length} stemmed chunks into "${COLLECTION_NAME}" (collection count=${count})`,
  );

  return stemmedChunks;
};

await embed();
