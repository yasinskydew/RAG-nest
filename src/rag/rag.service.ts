import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  type MessageEvent,
} from '@nestjs/common';
import {
  AiService,
  type AiStep,
  type AiTextResult,
  type AiTextStream,
} from '@nestjs/ai';
import { ChromaClient, type Collection } from 'chromadb';
import type { ModelMessage } from 'ai';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { catchError, defer, EMPTY, finalize, from, Observable, of } from 'rxjs';
import {
  CHROMA_CLIENT,
  CHROMA_COLLECTION,
  COLLECTION_NAME,
} from '../chroma/chroma.constants.js';
import type { AskRagDto } from './dto/ask-rag.dto.js';
import { loadStemmedDataBank } from './data-bank.util.js';
import { ChatMemoryService } from './chat-memory.service.js';
import type { RagSource } from './rag.types.js';

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);

  private collection: Collection;

  private readonly instructions = [
    'You are a friendly Twelve-Factor App assistant.',
    'Speak naturally and warmly, like a helpful colleague.',
    'You work in a ReAct loop: think, then call tools when you need facts, then answer.',
    'For questions about twelve-factor practices, call search_twelve_factor before answering.',
    'You may call the tool more than once with refined queries if the first results are weak.',
    'For greetings or "who are you" questions, introduce yourself and explain that you can explain the 12 factors and answer follow-ups in this chat thread — do not call tools.',
    'Use conversation history: resolve pronouns and follow-ups from previous turns.',
    'Cite relevant factor names when useful.',
    'Never invent twelve-factor rules that are not supported by tool results.',
    'Answer in the same language as the latest user message.',
    'Keep answers clear and concise.',
  ].join(' ');

  constructor(
    @Inject(CHROMA_CLIENT) private readonly chroma: ChromaClient,
    @Inject(CHROMA_COLLECTION) collection: Collection,
    private readonly ai: AiService,
    private readonly memory: ChatMemoryService,
  ) {
    this.collection = collection;
  }

  async ingest() {
    const dataBankRoot = path.resolve(process.cwd(), 'data/12factor');
    const chunks = loadStemmedDataBank(dataBankRoot);

    try {
      await this.chroma.deleteCollection({ name: COLLECTION_NAME });
    } catch {
      // collection may not exist yet
    }

    this.collection = await this.chroma.getOrCreateCollection({
      name: COLLECTION_NAME,
    });

    await this.collection.upsert({
      ids: chunks.map((chunk) => chunk.id),
      documents: chunks.map((chunk) => chunk.text),
      metadatas: chunks.map((chunk) => chunk.metadata),
    });

    const count = await this.collection.count();
    this.logger.log(`Ingested ${chunks.length} chunks (count=${count})`);

    return { upserted: chunks.length, count };
  }

  private prepareMessages(dto: AskRagDto): {
    threadId: string;
    question: string;
    messages: ModelMessage[];
  } {
    const question = dto.question.trim();
    if (!question) {
      throw new BadRequestException('question is required');
    }

    const threadId = dto.threadId?.trim() || randomUUID();
    const messages: ModelMessage[] = [
      ...this.memory.get(threadId),
      { role: 'user', content: question },
    ];

    return { threadId, question, messages };
  }

  async ask(dto: AskRagDto) {
    const { threadId, messages } = this.prepareMessages(dto);

    const result = await this.ai.generateText({
      label: 'rag-react',
      ...this.reactCallOptions(messages),
    });

    this.memory.set(threadId, [...messages, ...result.responseMessages]);

    return {
      threadId,
      answer: result.text,
      sources: this.extractSources(result.toolResults),
      steps: this.mapSteps(result.steps),
    };
  }

  streamAsk(dto: AskRagDto, signal: AbortSignal): Observable<MessageEvent> {
    const { threadId, messages } = this.prepareMessages(dto);

    return defer(() => {
      const stream = this.ai.streamText({
        label: 'rag-react-sse',
        ...this.reactCallOptions(messages),
        abortSignal: signal,
      });

      return from(this.iterateAskStream(stream, threadId, messages)).pipe(
        finalize(() => stream.abort('unsubscribed')),
      );
    }).pipe(
      catchError((error: unknown) => {
        if (signal.aborted) {
          return EMPTY;
        }

        this.logger.warn(
          `SSE stream failed for thread ${threadId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );

        return of(
          this.toSseEvent('error', {
            message:
              error instanceof Error ? error.message : 'Stream failed',
          }),
        );
      }),
    );
  }

  private reactCallOptions(messages: ModelMessage[]) {
    return {
      instructions: this.instructions,
      messages,
      tools: ['search_twelve_factor'] as const,
      maxSteps: 5,
      maxOutputTokens: 800,
    };
  }

  private async *iterateAskStream(
    stream: AiTextStream,
    threadId: string,
    messages: ModelMessage[],
  ): AsyncGenerator<MessageEvent> {
    yield this.toSseEvent('meta', { threadId });

    for await (const text of stream.textStream) {
      yield this.toSseEvent('token', { text });
    }

    const result = await stream.result;
    this.memory.set(threadId, [...messages, ...result.responseMessages]);
    yield this.toSseEvent('done', this.toAskPayload(threadId, result));
  }

  private toAskPayload(threadId: string, result: AiTextResult) {
    return {
      threadId,
      answer: result.text,
      sources: this.extractSources(result.toolResults),
      steps: this.mapSteps(result.steps),
    };
  }

  private mapSteps(steps: AiStep[]) {
    return steps.map((step) => ({
      index: step.index,
      finishReason: step.finishReason,
      tools: step.toolCalls.map((call) => call.toolName),
    }));
  }

  private toSseEvent(type: string, data: object): MessageEvent {
    return { type, data };
  }

  clearThread(threadId: string) {
    const cleared = this.memory.clear(threadId);
    return { threadId, cleared };
  }

  extractSources(
    toolResults: Array<{
      toolName: string;
      output?: unknown;
    }>,
  ): RagSource[] {
    const sources: RagSource[] = [];

    for (const toolResult of toolResults) {
      if (toolResult.toolName !== 'search_twelve_factor') {
        continue;
      }
      const output = toolResult.output as { sources?: RagSource[] } | undefined;
      if (output?.sources?.length) {
        sources.push(...output.sources);
      }
    }

    const seen = new Set<string>();
    return sources.filter((source) => {
      if (seen.has(source.id)) {
        return false;
      }
      seen.add(source.id);
      return true;
    });
  }
}
