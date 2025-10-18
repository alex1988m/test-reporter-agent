import { DBClient } from './client.js';
import * as lancedb from 'vectordb';
import { ChunkVector, CodeEmbedding } from '../types/global.js';
import type { AppLogger } from '../logger.js';
import { Config } from '../config/config.js';

interface LanceDBResult {
  chunk: string;
  vector: number[];
  _distance: number;
}

export class TableOps {
  private table: lancedb.Table<unknown> | null = null;
  private tableName: string;
  private dbClient: DBClient;
  private dimension: number;
  private readonly logger: AppLogger;
  private readonly config: Config;

  constructor(
    dbClient: DBClient,
    tableName: string,
    dimension: number,
    logger: AppLogger,
    config: Config,
  ) {
    this.dbClient = dbClient;
    this.config = config;
    this.tableName = `${tableName}_${this.config.getEmbeddingModelName()}`;
    this.dimension = dimension;
    this.logger = logger;
  }

  async open(): Promise<void> {
    try {
      const db = this.dbClient.getConnection();
      const tables = await db.tableNames();
      if (tables.includes(this.tableName)) {
        this.table = await db.openTable(this.tableName);
        return;
      }
      const dummyVector = Array(this.dimension).fill(0);
      await db.createTable(this.tableName, [
        { vector: dummyVector, chunk: 'dummy' },
      ]);
      this.table = await db.openTable(this.tableName);
      await this.table.delete('chunk = "dummy"');
      this.logger.info(`Opened table ${this.tableName}.`);
    } catch (error) {
      this.logger.error({ error }, `Error opening table ${this.tableName}`);
      throw error;
    }
  }

  async add(embeddings: CodeEmbedding[]): Promise<void> {
    if (!this.table) {
      throw new Error(`Table ${this.tableName} not opened.`);
    }
    try {
      await this.table.add(embeddings as unknown as Record<string, unknown>[]);
    } catch (error) {
      this.logger.error(
        { error },
        `Error adding embeddings to table ${this.tableName}`,
      );
      throw error;
    }
  }

  async query(embedding: number[], topK: number = 3): Promise<ChunkVector[]> {
    if (!this.table) {
      throw new Error(`Table ${this.tableName} not opened.`);
    }
    try {
      const results = (await this.table
        .search(embedding)
        .limit(topK)
        .execute()) as LanceDBResult[];
      return results.map((r, index) => ({
        id: index,
        chunk: r.chunk,
        vector: r.vector,
        distance: r._distance,
      }));
    } catch (error) {
      this.logger.error({ error }, `Error querying table ${this.tableName}`);
      throw error;
    }
  }
}
