import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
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

  @Post('chat/stream')
  async streamChat(@Body() body: unknown, @Res() res: Response) {
    let dto: AskRagDto;
    try {
      dto = askRagSchema.parse(body);
    } catch (error) {
      if (error instanceof ZodError) {
        throw new BadRequestException(error.issues);
      }
      throw error;
    }

    const { threadId, stream } = this.ragService.streamAsk(dto);

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    writeEvent('meta', { threadId });

    const onClose = () => {
      stream.abort('client disconnected');
    };
    res.on('close', onClose);

    try {
      for await (const text of stream.textStream) {
        writeEvent('token', { text });
      }

      const result = await stream.result;
      writeEvent('done', {
        threadId,
        answer: result.text,
        sources: this.ragService.extractSources(result.toolResults),
        steps: result.steps.map((step) => ({
          index: step.index,
          finishReason: step.finishReason,
          tools: step.toolCalls.map((call) => call.toolName),
        })),
      });
    } catch (error) {
      writeEvent('error', {
        message: error instanceof Error ? error.message : 'Stream failed',
      });
    } finally {
      res.off('close', onClose);
      res.end();
    }
  }

  @Delete('threads/:threadId')
  clearThread(@Param('threadId') threadId: string) {
    return this.ragService.clearThread(threadId);
  }
}
