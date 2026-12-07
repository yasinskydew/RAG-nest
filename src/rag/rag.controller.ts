import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Param,
  Post,
  RequestMethod,
  Sse,
  SseSignal,
  type MessageEvent,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { ZodError } from 'zod';
import { askRagSchema, type AskRagDto } from './dto/ask-rag.dto.js';
import { RagService } from './rag.service.js';

@Controller('rag')
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('ingest')
  ingest() {
    return this.ragService.ingest();
  }

  @Post('ask')
  ask(@Body() body: unknown) {
    try {
      const dto: AskRagDto = askRagSchema.parse(body);
      return this.ragService.ask(dto);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new BadRequestException(error.issues);
      }
      throw error;
    }
  }

  @Sse('chat/stream', { method: RequestMethod.POST })
  streamChat(
    @Body() body: unknown,
    @SseSignal() signal: AbortSignal,
  ): Observable<MessageEvent> {
    try {
      const dto: AskRagDto = askRagSchema.parse(body);
      return this.ragService.streamAsk(dto, signal);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new BadRequestException(error.issues);
      }
      throw error;
    }
  }

  @Delete('threads/:threadId')
  clearThread(@Param('threadId') threadId: string) {
    return this.ragService.clearThread(threadId);
  }
}
