import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { AiService } from '@nestjs/ai';
import type { Collection } from 'chromadb';
import path from 'node:path';
import { CHROMA_COLLECTION } from '../chroma/chroma.constants.js';
import type { AskRagDto } from './dto/ask-rag.dto.js';
import { loadStemmedCorpus, stemText } from './corpus.util.js';

export type RagSource = {
  id: string;
  factor?: string;
  source?: string;
  distance?: number;
  document: string;
};

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  constructor(
    @Inject(CHROMA_COLLECTION) private readonly collection: Collection,
    private readonly ai: AiService,
  ) {}

  async ingest() {
    const dataFolder = path.resolve(
      process.cwd(),
      'data/12factor/en',
    );
    const chunks = loadStemmedCorpus(dataFolder);

    await this.collection.delete({});
    await this.collection.upsert({
      ids: chunks.map((chunk) => chunk.id),
      documents: chunks.map((chunk) => chunk.text),
      metadatas: chunks.map((chunk) => chunk.metadata),
    });

    const count = await this.collection.count();
    this.logger.log(`Ingested ${chunks.length} chunks (count=${count})`);

    return { upserted: chunks.length, count };
  }

  async ask(dto: AskRagDto) {
    const question = dto.question.trim();
    if (!question) {
      throw new BadRequestException('question is required');
    }

    const nResults = dto.nResults ?? 3;
    const queryText = stemText(question);

    const results = await this.collection.query({
      queryTexts: [queryText],
      nResults,
      include: ['documents', 'metadatas', 'distances'],
    });

    const sources = this.mapSources(results);
    if (sources.length === 0) {
      return {
        answer: 'Недостаточно контекста в индексе 12factor для ответа.',
        sources: [],
      };
    }

    const context = sources
      .map(
        (source, index) =>
          `[${index + 1}] factor=${source.factor ?? 'unknown'} source=${source.source ?? 'unknown'}\n${source.document}`,
      )
      .join('\n\n');

    const { text } = await this.ai.generateText({
      label: 'rag-ask',
      instructions: [
        'You are a Twelve-Factor App assistant.',
        'Answer ONLY using the provided context.',
        'If the context is insufficient, say you do not know.',
        'Cite relevant factor names when possible.',
        'Keep the answer concise.',
      ].join(' '),
      prompt: `Context:\n${context}\n\nQuestion: ${question}`,
      maxOutputTokens: 600,
    });

    return {
      answer: text,
      sources,
    };
  }

  private mapSources(results: Awaited<ReturnType<Collection['query']>>): RagSource[] {
    const ids = results.ids[0] ?? [];
    const documents = results.documents?.[0] ?? [];
    const metadatas = results.metadatas?.[0] ?? [];
    const distances = results.distances?.[0] ?? [];

    return ids.map((id, index) => {
      const metadata = metadatas[index] ?? {};
      return {
        id,
        factor:
          typeof metadata.factor === 'string' ? metadata.factor : undefined,
        source:
          typeof metadata.source === 'string' ? metadata.source : undefined,
        distance: distances[index] ?? undefined,
        document: documents[index] ?? '',
      };
    });
  }
}
