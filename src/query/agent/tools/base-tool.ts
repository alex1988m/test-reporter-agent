import { Tool } from 'langchain/tools';
import { IEmbeddingDatabase } from '../../../db/db.js';
import { AstParser } from '../../../ast/parser.js';
import { EmbeddingModel } from '../../../models/embedding/base-model.js';
import { ImportFilter } from '../../../ast/import-filter.js';
import { ToolError } from '../../../errors.js';
import { ChunkVector } from '../../../types/global.js';
import { FileSystem } from '../../../processors/fs.js';

export interface CodeToolResult {
  code: string;
  error?: string;
}

/**
 * Base class for all LangChain code tools
 */
export abstract class BaseTool extends Tool {
  constructor(
    protected db: IEmbeddingDatabase,
    protected model: EmbeddingModel,
    protected fs: FileSystem,
  ) {
    super();
  }

  abstract get name(): string;
  abstract get description(): string;

  /**
   * Process error and return a formatted error message
   */
  protected handleError(error: unknown): CodeToolResult {
    let errorMessage = 'Unknown error occurred';

    if (error instanceof ToolError) {
      errorMessage = error.message;
    } else if (error instanceof Error) {
      errorMessage = `Error: ${error.message}`;
    }

    return {
      code: '',
      error: errorMessage,
    };
  }

  /**
   * Create AST parser and import filter for the given source code
   */
  protected createCodeProcessors(
    source: string,
    sourceFile: string,
  ): { parser: AstParser; filter: ImportFilter } {
    const parser = new AstParser(source, sourceFile);
    const filter = new ImportFilter(source, sourceFile);
    return { parser, filter };
  }

  /**
   * Format the code result with proper error handling
   */
  protected formatResult(code: string | null): CodeToolResult {
    if (!code) {
      return {
        code: '',
        error: 'No matching code found',
      };
    }

    return {
      code,
    };
  }

  /**
   * Query database using generated embeddings
   */
  protected async queryWithEmbedding(text: string): Promise<ChunkVector[]> {
    const embedding = await this.model.generateEmbedding(text);
    const [result] = await this.db.query(embedding, 1);
    return result;
  }

  /**
   * Execute the tool's operation
   * This method must be implemented by concrete tool classes
   */
  abstract _call(params: Record<string, unknown>): Promise<CodeToolResult>;
}
