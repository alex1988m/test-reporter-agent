import ts from 'typescript';
import { ApiTestMetadataCollector } from '../collectors/api-test.js';
import { Tokenizer } from '../../models/tokenizer/tokenizer.js';
import { IChunkExtractor } from '../file-processor.js';
import { IFileSystem } from '../types.js';
import { AppLogger } from '../../logger.js';

export class ApiTestMetadataExtractor implements IChunkExtractor {
  private readonly tokenizer: Tokenizer;
  private readonly collector: ApiTestMetadataCollector;
  private readonly fs: IFileSystem;

  constructor(
    tokenizer: Tokenizer,
    fs: IFileSystem,
    private readonly logger: AppLogger,
  ) {
    this.tokenizer = tokenizer;
    this.collector = new ApiTestMetadataCollector(logger);
    this.fs = fs;
  }

  private createSourceFile(filePath: string, content: string): ts.SourceFile {
    return ts.createSourceFile(filePath, content, ts.ScriptTarget.ES2015, true);
  }

  async extract(filePath: string): Promise<string[]> {
    const content = await this.fs.readFile(filePath);
    const sourceFile = this.createSourceFile(filePath, content);

    ts.forEachChild(sourceFile, node => this.collector.visit(node, sourceFile));

    const baseMetadata = {
      file: filePath,
    };

    const contentChunks = this.tokenizer.splitIntoChunks(
      this.collector.getContent(), // Using getter method instead of accessing protected property
    );

    return contentChunks.map(chunk => {
      const metadata = {
        ...baseMetadata,
        content: chunk,
      };
      return JSON.stringify(metadata);
    });
  }
}
