import { Controller, Get, Inject } from '@nestjs/common';
import { AppService } from './app.service';
import { ChromaClient } from 'chromadb';
import { v4 as uuidv4 } from 'uuid';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Inject('CHROMA_CONNECTION') private readonly chromaDB: ChromaClient
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello()
  }
}
