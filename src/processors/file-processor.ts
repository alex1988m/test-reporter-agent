import { AppLogger } from '../logger.js';
import { EmbeddingModel } from '../models/embedding/base-model.js';
import { ChunkExtractorFactory, ChunkExtractors } from './extractor-factory.js';
import { IEmbeddingDatabase } from '../db/db.js';
import { TableType, CodeEmbedding } from '../types/global.js';
import { IFileSystem, IFileProcessor } from './types.js';
import { TABLES } from '../db/db.js';
import { Config } from '../config/config.js';

export interface IChunkExtractor {
  extract(filePath: string): Promise<string[]>;
}

export class FileProcessor implements IFileProcessor {
  private readonly extractors: ChunkExtractors;
  private readonly fileRules: Array<
    [RegExp, TableType, (extractors: ChunkExtractors) => IChunkExtractor]
  >;

  constructor(
    private readonly logger: AppLogger,
    private readonly fs: IFileSystem,
    private readonly db: IEmbeddingDatabase,
    private readonly model: EmbeddingModel,
    private readonly config: Config,
  ) {
    this.extractors = ChunkExtractorFactory.createExtractors(this.fs, this.config);
    this.fileRules = [
      [/test\.ts$/, 'api_tests', e => e.apiTestExtractor],
      [/src\/ui\/steps/, 'ui_steps', e => e.uiStepExtractor],
      [/src\/ui\/pages/, 'ui_pages', e => e.uiPageExtractor],
      [/src\/ui\/features.*\.feature$/, 'ui_tests', e => e.uiFeatureExtractor],
    ];
  }

  private getExtractor(file: string): IChunkExtractor {
    const matchedRule = this.fileRules.find(([pattern]) => pattern.test(file));
    if (matchedRule) return matchedRule[2](this.extractors);
    return this.extractors.serviceExtractor;
  }

  private getCategory(file: string): TableType {
    const matchedRule = this.fileRules.find(([pattern]) => pattern.test(file));
    return matchedRule ? matchedRule[1] : 'services';
  }

  private async generateEmbedding(chunk: string): Promise<CodeEmbedding> {
    const vector = await this.model.generateEmbedding(chunk);
    return { vector, chunk };
  }

  private async _processFile(filePath: string): Promise<CodeEmbedding[]> {
    const extractor = this.getExtractor(filePath);
    const chunks = await extractor.extract(filePath);
    return Promise.all(chunks.map(chunk => this.generateEmbedding(chunk)));
  }

  private async processFile(filePath: string): Promise<CodeEmbedding[]> {
    try {
      return await this._processFile(filePath);
    } catch (error) {
      this.logger.error(
        {
          filePath,
          error: error instanceof Error ? error : { message: 'Unknown error' },
        },
        'Error processing file',
      );
      return [];
    }
  }

  private async processBatch(files: string[], table: TableType): Promise<void> {
    const embeddings = await Promise.all(
      files.map(file => this.processFile(file)),
    );
    const validEmbeddings = embeddings.flat().filter(e => e);

    if (validEmbeddings.length > 0) {
      await this.db.addEmbeddings(validEmbeddings, table);
    }
  }

  private groupFilesByCategory(files: string[]): Record<TableType, string[]> {
    return files.reduce<Record<TableType, string[]>>(
      (acc, file) => {
        const category = this.getCategory(file);
        acc[category] = [...(acc[category] || []), file];
        return acc;
      },
      {} as Record<TableType, string[]>,
    );
  }

  async process(folderPath: string): Promise<void> {
    this.logger.info({ folderPath }, 'Starting file processing');
    const files = await this.fs.readDirRecursive(folderPath);
    this.logger.debug(`Found ${files.length} files to process`);

    const fileCategories = this.groupFilesByCategory(files);

    const BATCH_SIZE = 100;
    for (const table of TABLES) {
      const categoryFiles = fileCategories[table] || [];
      if (categoryFiles.length === 0) continue;

      const batchCount = Math.ceil(categoryFiles.length / BATCH_SIZE);
      this.logger.debug(`Processing ${table}: ${batchCount} batches total`);

      for (let i = 0; i < categoryFiles.length; i += BATCH_SIZE) {
        const currentBatch = Math.floor(i / BATCH_SIZE) + 1;
        const batch = categoryFiles.slice(i, i + BATCH_SIZE);
        this.logger.debug(
          `Processing ${table} batch ${currentBatch}/${batchCount}`,
        );
        await this.processBatch(batch, table);
      }
    }
    this.logger.info({ folderPath }, 'File processing completed');
    this.logger.info('Finished files processing');
  }
}
