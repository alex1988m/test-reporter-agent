import { BaseTool, CodeToolResult } from './base-tool.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import { EmbeddingModel } from '../../../models/embedding/base-model.js';
import { IEmbeddingDatabase } from '../../../db/db.js';
import { FileSystem } from '../../../processors/fs.js';
import { Config } from '../../../config/config.js';
import { ChunkVector, ParsedChunk } from '../../../types/global.js';

interface ReadFileParams {
  file_path: string;
}

/**
 * LangChain tool for reading entire file contents
 * To be used sparingly, only when full file context is necessary
 */
export class ReadFileTool extends BaseTool {
  constructor(
    protected db: IEmbeddingDatabase,
    protected model: EmbeddingModel,
    protected fs: FileSystem,
    private readonly config: Config,
  ) {
    super(db, model, fs);
  }

  get name(): string {
    return 'read_file';
  }

  get description(): string {
    return 'Reads the beginning of a file up to a configured line limit (ENRICHMENT_LINE_LIMIT). Use sparingly. Parameters: file_path (required)';
  }

  async _call(params: Record<string, unknown>): Promise<CodeToolResult> {
    try {
      const { file_path } = this.validateParams(params);
      return await this.readFile(file_path);
    } catch (error) {
      return this.handleError(error);
    }
  }

  private normalizeExtension(filePath: string): string {
    return filePath.endsWith('.js')
      ? filePath.replace(/\.js$/, '.ts')
      : filePath;
  }

  private validateParams(params: Record<string, unknown>): ReadFileParams {
    const file_path = params.file_path;
    if (!file_path || typeof file_path !== 'string') {
      throw new Error('file_path parameter is required and must be a string');
    }

    // Ensure the path is relative and safe
    if (path.isAbsolute(file_path)) {
      throw new Error('Absolute paths are not allowed');
    }

    const normalizedPath = path.normalize(file_path);
    if (normalizedPath.startsWith('..')) {
      throw new Error(
        'Path traversal outside the project directory is not allowed',
      );
    }

    return { file_path: this.normalizeExtension(normalizedPath) };
  }

  private async readTSFile(filePath: string): Promise<CodeToolResult> {
    try {
      const lineLimit = this.config.get('analysis').enrichmentLineLimit;
      const content = await this.fs.readFirstNLines(filePath, lineLimit);
      return this.formatResult(content);
    } catch {
      return {
        code: '',
        error: `Failed to read file: ${filePath}`,
      };
    }
  }

  private async searchFile(fileName: string): Promise<CodeToolResult> {
    try {
      const chunks = await this.queryWithEmbedding(path.basename(fileName));

      if (!chunks?.length) {
        return {
          code: '',
          error: `No matching files found for: ${fileName}`,
        };
      }

      const bestChunk: ChunkVector = chunks[0];
      const parsedChunk: ParsedChunk = JSON.parse(bestChunk.chunk);

      if (!parsedChunk?.file) {
        return {
          code: '',
          error: `Invalid chunk data for: ${fileName}`,
        };
      }

      const lineLimit = this.config.get('analysis').enrichmentLineLimit;
      const content = await this.fs.readFirstNLines(parsedChunk.file, lineLimit);
      return this.formatResult(content);
    } catch {
      return {
        code: '',
        error: `Failed to search file: ${fileName}`,
      };
    }
  }

  private determineInitialPath(filePath: string): string {
    const projectRootAbsPath = path.normalize(this.config.getFolderPath());
    const projectRootBaseName = path.basename(projectRootAbsPath);

    const startsWithProjectRootName =
      filePath.startsWith(projectRootBaseName + path.sep) ||
      filePath === projectRootBaseName;

    return startsWithProjectRootName
      ? path.join(path.dirname(projectRootAbsPath), filePath)
      : path.join(projectRootAbsPath, filePath);
  }

  private async readFile(file_path: string): Promise<CodeToolResult> {
    const absolutePath = this.determineInitialPath(file_path);
    const tsResult = await this.readTSFile(absolutePath);

    if (!tsResult.error) {
      return tsResult;
    }

    const embeddingResult = await this.searchFile(file_path);
    if (!embeddingResult.error) {
      return embeddingResult;
    }

    return {
      code: '',
      error: `File not found: ${file_path}. Tried both direct read and embedding search.`,
    };
  }
}
