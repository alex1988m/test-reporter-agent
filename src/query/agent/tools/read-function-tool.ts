import { BaseTool, CodeToolResult } from './base-tool.js';
import { createFilteredCode } from '../../../ast/import-filter.js';
import { EmbeddingModel } from '../../../models/embedding/base-model.js';
import { ChunkVector, ParsedChunk } from '../../../types/global.js';
import { IEmbeddingDatabase } from '../../../db/db.js';
import { FileSystem } from '../../../processors/fs.js';

/**
 * LangChain tool for reading function implementations with their imports
 */
export class ReadFunctionTool extends BaseTool {
  constructor(
    protected db: IEmbeddingDatabase,
    protected model: EmbeddingModel,
    protected fs: FileSystem,
  ) {
    super(db, model, fs);
  }

  get name(): string {
    return 'read_function';
  }

  get description(): string {
    return 'Reads the implementation of a standalone function. Parameters: function_name (required)';
  }

  async _call(params: Record<string, unknown>): Promise<CodeToolResult> {
    try {
      const function_name = this.validateParams(params);
      const chunks = await this.queryWithEmbedding(`function ${function_name}`);

      if (!chunks.length) {
        return this.formatResult(null);
      }

      // Get the most relevant chunk
      const { chunk } = chunks[0];
      return await this.processChunk(chunk, function_name);
    } catch (error) {
      return this.handleError(error);
    }
  }

  private validateParams(params: Record<string, unknown>): string {
    const function_name = params.function_name;
    if (!function_name || typeof function_name !== 'string') {
      throw new Error(
        'function_name parameter is required and must be a string',
      );
    }

    return function_name;
  }

  private async processChunk(
    chunk: string,
    function_name: string,
  ): Promise<CodeToolResult> {
    const parsedChunk: ParsedChunk = JSON.parse(chunk);
    const source = await this.fs.readFile(parsedChunk.file);

    const { parser, filter } = this.createCodeProcessors(
      source,
      parsedChunk.file,
    );

    const functionNode = parser.findFunction(function_name);
    if (!functionNode) {
      return this.formatResult(null);
    }

    const imports = filter.filterImportsForNode(functionNode);
    const code = createFilteredCode(
      functionNode,
      imports,
      parser['sourceFile'],
    );

    return this.formatResult(code);
  }
}
