import { BaseTool, CodeToolResult } from './base-tool.js';
import { createFilteredCode } from '../../../ast/import-filter.js';
import { EmbeddingModel } from '../../../models/embedding/base-model.js';
import { ChunkVector, ParsedChunk } from '../../../types/global.js';
import { IEmbeddingDatabase } from '../../../db/db.js';
import { FileSystem } from '../../../processors/fs.js';

interface ReadMethodParams {
  class_name: string | undefined;
  method_name: string;
}

/**
 * LangChain tool for reading method implementations with their imports
 */
export class ReadMethodTool extends BaseTool {
  constructor(
    protected db: IEmbeddingDatabase,
    protected model: EmbeddingModel,
    protected fs: FileSystem,
  ) {
    super(db, model, fs);
  }

  get name(): string {
    return 'read_method';
  }

  get description(): string {
    return 'Reads the implementation of a method, optionally within a specified class, along with relevant imports. Parameters: method_name (required), class_name (optional)';
  }

  async _call(params: Record<string, unknown>): Promise<CodeToolResult> {
    try {
      const { class_name, method_name } = this.validateParams(params);
      const chunkVector = await this.findMethodChunk(method_name, class_name);

      if (!chunkVector?.chunk) {
        return this.formatResult(null);
      }

      return await this.processChunk(chunkVector.chunk, class_name || '', method_name);
    } catch (error) {
      return this.handleError(error);
    }
  }

  private validateParams(params: Record<string, unknown>): ReadMethodParams {
    const method_name = params.method_name;
    if (!method_name || typeof method_name !== 'string') {
      throw new Error('method_name parameter is required and must be a string');
    }

    const class_name = params.class_name;
    if (class_name !== undefined && typeof class_name !== 'string') {
      throw new Error('class_name parameter must be a string if provided');
    }

    return { method_name, class_name };
  }

  private async findMethodChunk(methodName: string, className?: string): Promise<ChunkVector | undefined> {
    const searchText = className
      ? `method ${methodName} in class ${className}`
      : `method ${methodName}`;
    const results = await this.queryWithEmbedding(searchText);
    return results?.[0]; // Берем первый, самый релевантный результат
  }

  private async processChunk(
    chunk: string,
    class_name: string,
    method_name: string,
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

    const methodNode = parser.findMethod(classNode, method_name);
    if (!methodNode) {
      return this.formatResult(null);
    }

    const imports = filter.filterImportsForNode(methodNode);

    // Create minimal class wrapper for the method
    const classWrapper = `class ${class_name} {\n  ${parser.getNodeText(methodNode)}\n}`;
    const code = [
      ...imports.map(
        imp => `import { ${imp.specifiers.join(', ')} } from '${imp.source}';`,
      ),
      '',
      classWrapper,
    ].join('\n');

    return this.formatResult(code);
  }
}
