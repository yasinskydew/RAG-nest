import { Inject, Injectable } from '@nestjs/common';
import { AgentFunction } from '@nestjs/ai';
import type { Collection } from 'chromadb';
import { z } from 'zod';
import { CHROMA_COLLECTION } from '../chroma/chroma.constants.js';
import { stemText } from './corpus.util.js';
import type { RagSource } from './rag.types.js';

const searchInputSchema = z.object({
  query: z
    .string()
    .min(1)
    .describe('Search query about Twelve-Factor methodology'),
  nResults: z
    .number()
    .int()
    .min(1)
    .max(8)
    .optional()
    .describe('How many chunks to retrieve (default 3)'),
  lang: z
    .enum(['en', 'ru'])
    .optional()
    .describe('Optional language filter for retrieved chunks'),
});

@Injectable()
export class RagTools {
  constructor(
    @Inject(CHROMA_COLLECTION) private readonly collection: Collection,
  ) {}

  @AgentFunction({
    name: 'search_twelve_factor',
    description:
      'Search the Twelve-Factor knowledge base. Use for questions about the 12 factors, practices, and definitions. Call again with a refined query if needed.',
    inputSchema: searchInputSchema,
  })
  async searchTwelveFactor(
    input: z.infer<typeof searchInputSchema>,
  ): Promise<{ sources: RagSource[] }> {
    const nResults = input.nResults ?? 3;
    const results = await this.collection.query({
      queryTexts: [stemText(input.query)],
      nResults,
      include: ['documents', 'metadatas', 'distances'],
      ...(input.lang
        ? { where: { lang: input.lang } }
        : {}),
    });

    return { sources: this.mapSources(results) };
  }

  private mapSources(
    results: Awaited<ReturnType<Collection['query']>>,
  ): RagSource[] {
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
        lang: typeof metadata.lang === 'string' ? metadata.lang : undefined,
        distance: distances[index] ?? undefined,
        document: documents[index] ?? '',
      };
    });
  }
}
