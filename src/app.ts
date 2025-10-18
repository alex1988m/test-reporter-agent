import { IEmbeddingDatabase } from './db/db.js';
import { FileProcessor } from './processors/file-processor.js';
import { LaunchProcessor } from './query/launch-processor.js';
import { MultiLaunchProcessor } from './query/multi-launch-processor.js';
import { ILlmClient } from './models/llm/types.js';
import { AppError, DatabaseError } from './errors.js';
import { AppLogger } from './logger.js';
import { Config } from './config/config.js';

export class App {
  private isDbConnected = false;

  constructor(
    private logger: AppLogger,
    private db: IEmbeddingDatabase,
    private fileProcessor: FileProcessor,
    private launchProcessor: LaunchProcessor,
    private multiLaunchProcessor: MultiLaunchProcessor,
    private llmClient: ILlmClient,
    private config: Config,
  ) {
    this.logger.info('App instance created');
  }

  private _handleError(error: unknown): void {
    const logObject: Record<string, unknown> = {};

    if (error instanceof AppError) {
      logObject.code = error.code;
      logObject.message = error.message;
      if (error.context) logObject.context = error.context;
      if (error.stack) logObject.stack = error.stack;
      this.logger.error(
        { err: error, ...logObject },
        logObject.message as string | undefined,
      );
    } else if (error instanceof Error) {
      logObject.code = 'UNKNOWN_ERROR';
      logObject.message = error.message;
      if (error.stack) logObject.stack = error.stack;
      this.logger.error(
        { err: error, ...logObject },
        logObject.message as string | undefined,
      );
    } else {
      logObject.code = 'UNKNOWN_ERROR';
      logObject.detail = String(error);
      this.logger.error(logObject, 'An unknown error occurred');
    }
  }

  private async ensureDbConnected(): Promise<void> {
    this.logger.debug('Ensuring DB connection...');
    if (this.isDbConnected) return;

    try {
      await this.db.connect(this.config.getDbUri());
      this.isDbConnected = true;
      this.logger.info('Database connected successfully');
    } catch (error) {
      this.logger.error({ err: error }, 'Failed to connect to database');
      throw new DatabaseError('Failed to connect to database', 'connect', {
        cause: error,
      });
    }
  }

  async processFiles() {
    const folderPath = this.config.getFolderPath();
    this.logger.info({ folderPath }, 'Starting file processing');
    try {
      await this.ensureDbConnected();
      await this.fileProcessor.process(folderPath);
      this.logger.info(
        { folderPath },
        'File processing completed successfully',
      );
    } catch (error) {
      this._handleError(error);
    }
  }

  async processLaunch(launchId: string) {
    this.logger.info({ launchId }, 'Starting launch processing');
    try {
      await this.ensureDbConnected();
      await this.launchProcessor.process(launchId);
      this.logger.info(
        { launchId },
        'Launch processing completed successfully',
      );
    } catch (error) {
      this._handleError(error);
    } finally {
      await this.llmClient.shutdown();
    }
  }

  async processLaunches(launchIds: string[]) {
    this.logger.info({ launchIds }, 'Starting multiple launches processing');
    try {
      await this.ensureDbConnected();
      await this.multiLaunchProcessor.process(launchIds);
      this.logger.info(
        { count: launchIds.length },
        'Multiple launches processing completed successfully',
      );
    } catch (error) {
      this._handleError(error);
    } finally {
      await this.llmClient.shutdown();
    }
  }
}
