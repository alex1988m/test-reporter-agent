import { BaseTool, CodeToolResult } from './base-tool.js';
import { EmbeddingModel } from '../../../models/embedding/base-model.js';
import { ChunkVector, ParsedChunk } from '../../../types/global.js';
import { IEmbeddingDatabase } from '../../../db/db.js';
import { FileSystem } from '../../../processors/fs.js';
import { createFilteredCode } from '../../../ast/import-filter.js';


/**
 * LangChain tool for reading class implementations with their imports
 */
export class ReadClassTool extends BaseTool {
  constructor(
    protected db: IEmbeddingDatabase,
    protected model: EmbeddingModel,
    protected fs: FileSystem,
  ) {
    super(db, model, fs);
  }

  get name(): string {
    return 'read_class';
  }

  get description(): string {
    return 'Reads the implementation of a class with its relevant imports. Parameters: class_name (required)';
  }

  async _call(params: Record<string, unknown>): Promise<CodeToolResult> {
    try {
      const className = this.validateParams(params);
      const chunkVector = await this.findClassChunk(className);

      if (!chunkVector?.chunk) {
        return this.formatResult(null);
      }

      return await this.processChunk(chunkVector.chunk, className);
    } catch (error) {
      return this.handleError(error);
    }
  }

  private validateParams(params: Record<string, unknown>): string {
    const class_name = params.class_name;
    if (!class_name || typeof class_name !== 'string') {
      throw new Error('class_name parameter is required and must be a string');
    }

    return class_name;
  }

  private async findClassChunk(className: string): Promise<ChunkVector | undefined> {
    const searchText = `class ${className}`;
    const results = await this.queryWithEmbedding(searchText);
    return results?.[0];
  }

  private async processChunk(
    chunk: string,
    class_name: string,
  ): Promise<CodeToolResult> {
    const parsedChunk: ParsedChunk = JSON.parse(chunk);
    const source = await this.fs.readFile(parsedChunk.file);

    const { parser, filter } = this.createCodeProcessors(
      source,
      parsedChunk.file,
    );

    const classNode = parser.findClass(class_name);
    if (!classNode) {
      return this.formatResult(null);
    }

    const imports = filter.filterImportsForNode(classNode);
    const code = createFilteredCode(classNode, imports, parser['sourceFile']);

    return this.formatResult(code);
  }
}
