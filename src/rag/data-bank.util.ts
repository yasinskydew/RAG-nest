import fs from 'node:fs';
import path from 'node:path';
import { stemmer } from 'stemmer';

export const CHUNK_SIZE = 800;
export const CHUNK_OVERLAP = 150;
export const DATA_BANK_LANGS = ['en', 'ru'] as const;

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

export const chunkText = (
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

export const stemText = (text: string): string =>
  text.replace(/[A-Za-z']+/g, (token) => stemmer(token.toLowerCase()));

export const stemChunks = (chunks: DocumentChunk[]): DocumentChunk[] =>
  chunks.map((chunk) => ({
    ...chunk,
    text: stemText(chunk.text),
    metadata: {
      ...chunk.metadata,
      stemmed: true,
    },
  }));

export const parseMarkdownFolder = (
  folderPath: string,
  lang: string,
): DocumentChunk[] => {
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
        id: `${lang}-${factor}-${chunkIndex}`,
        text,
        metadata: {
          factor,
          source: path.relative(path.resolve(folderPath, '../..'), source),
          lang,
          chunkIndex,
          stemmed: false,
        },
      });
    });
  }

  return documents;
};

export const loadStemmedDataBank = (
  dataBankRoot = path.resolve(process.cwd(), 'data/12factor'),
  langs: readonly string[] = DATA_BANK_LANGS,
): DocumentChunk[] => {
  const documents: DocumentChunk[] = [];

  for (const lang of langs) {
    const folderPath = path.join(dataBankRoot, lang);
    if (!fs.existsSync(folderPath)) {
      continue;
    }
    documents.push(...parseMarkdownFolder(folderPath, lang));
  }

  return stemChunks(documents);
};
