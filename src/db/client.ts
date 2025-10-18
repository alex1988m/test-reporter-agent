import * as lancedb from 'vectordb';
import { AppLogger } from '../logger.js';
import { TOKENS } from '../di/container.js';

export class DBClient {
  private db: lancedb.Connection | null = null;

  constructor(private readonly logger: AppLogger) {}

  async connect(uri: string): Promise<void> {
    try {
      this.db = await lancedb.connect(uri);
      this.logger.info(`Connected to LanceDB at ${uri}.`);
    } catch (error) {
      this.logger.error({ err: error }, 'Error connecting to LanceDB');
      throw error;
    }
  }

  getConnection(): lancedb.Connection {
    if (!this.db) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.db;
  }
}
