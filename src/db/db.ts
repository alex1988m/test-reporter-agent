import { CodeEmbedding, TableType, ChunkVector } from '../types/global.js';
import { DBClient } from './client.js';
import { TableOps } from './table.js';
import type { AppLogger } from '../logger.js';
import { Config } from '../config/config.js';

export interface IEmbeddingDatabase {
  connect(uri: string): Promise<void>;
  addEmbeddings(
    embeddings: CodeEmbedding[],
    tableType: TableType,
  ): Promise<void>;
  query(embedding: number[], topK: number): Promise<ChunkVector[][]>;
}

export const TABLES = [
  'services',
  'api_tests',
  // TODO: turn on to use UI related context
  // 'ui_steps',
  // 'ui_pages',
  // 'ui_tests',
] as const;

export class EmbeddingDatabase implements IEmbeddingDatabase {
  private tables: Map<TableType, TableOps>;

  constructor(
    private readonly dbClient: DBClient,
    private readonly dimension: number,
    private readonly logger: AppLogger,
    private readonly config: Config,
  ) {
    this.tables = new Map();
  }

  async connect(uri: string): Promise<void> {
    await this.dbClient.connect(uri);

    for (const tableType of TABLES) {
      const tableOps = new TableOps(
        this.dbClient,
        tableType,
        this.dimension,
        this.logger,
        this.config,
      );
      await tableOps.open();
      this.tables.set(tableType, tableOps);
    }
  }

  async addEmbeddings(
    embeddings: CodeEmbedding[],
    tableType: TableType,
  ): Promise<void> {
    const table = this.tables.get(tableType);
    if (!table) {
      throw new Error(`Table ${tableType} not initialized.`);
    }
    await table.add(embeddings);
  }

  async query(embedding: number[], topK: number): Promise<ChunkVector[][]> {
    const results: ChunkVector[][] = await Promise.all(
      TABLES.map(async tableType => {
        const table = this.tables.get(tableType);
        if (!table) {
          throw new Error(`Table ${tableType} not initialized.`);
        }
        return table.query(embedding, topK);
      }),
    );

    return results;
  }
}
