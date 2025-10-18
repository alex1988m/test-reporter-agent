import { UiFeatureMetadataCollector } from '../collectors/ui-feature.js';
import { Tokenizer } from '../../models/tokenizer/tokenizer.js';
import { IChunkExtractor } from '../file-processor.js';
import { IFileSystem } from '../types.js';
import { AppLogger } from '../../logger.js';

export class UiFeatureMetadataExtractor implements IChunkExtractor {
  private readonly tokenizer: Tokenizer;
  private readonly collector: UiFeatureMetadataCollector;
  private readonly fs: IFileSystem;

  constructor(
    tokenizer: Tokenizer,
    fs: IFileSystem,
    private readonly logger: AppLogger,
  ) {
    this.tokenizer = tokenizer;
    this.fs = fs;
    this.collector = new UiFeatureMetadataCollector(logger);
  }

  async extract(filePath: string): Promise<string[]> {
    // For feature files we directly process content from the file
    const content = await this.fs.readFile(filePath);
    await this.collector.processContent(filePath, content);

    const baseMetadata = {
      file: filePath,
    };

    const contentChunks = this.tokenizer.splitIntoChunks(
      this.collector.getContent(),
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
