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

  @Get('chroma')
  async getChroma() {
    try {
      console.log(this.chromaDB)

      let collection = await this.chromaDB.getCollection({
        name: 'my_collection',
      });

      if (!collection) {
        collection = await this.chromaDB.createCollection({
          name: "my_collection",
        });
      }  
      await collection.add({
        ids: [uuidv4(), uuidv4()],
        documents: [
          "This is a document about pineapple",
          "This is a document about oranges",
        ],
      });
      return 'added'

    } catch (err) {
      console.log(err)
    }
  }

  @Get('chroma-data')
  async getData(): Promise<any> {
    const collection = await this.chromaDB.getCollection({
      name: 'my_collection',
    });
    return collection.get();
  }
}
