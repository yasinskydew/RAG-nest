import { Injectable } from '@nestjs/common';
import type { ModelMessage } from 'ai';

@Injectable()
export class ChatMemoryService {
  private readonly threads = new Map<string, ModelMessage[]>();
  private readonly maxMessages = 40;

  get(threadId: string): ModelMessage[] {
    return [...(this.threads.get(threadId) ?? [])];
  }

  append(threadId: string, messages: ModelMessage[]): ModelMessage[] {
    const next = [...this.get(threadId), ...messages];
    const trimmed =
      next.length > this.maxMessages
        ? next.slice(next.length - this.maxMessages)
        : next;
    this.threads.set(threadId, trimmed);
    return trimmed;
  }

  set(threadId: string, messages: ModelMessage[]): void {
    const trimmed =
      messages.length > this.maxMessages
        ? messages.slice(messages.length - this.maxMessages)
        : messages;
    this.threads.set(threadId, trimmed);
  }

  clear(threadId: string): boolean {
    return this.threads.delete(threadId);
  }

  has(threadId: string): boolean {
    return this.threads.has(threadId);
  }
}
