import { INode, AgentState, AnalysisNodeName, ToolCall } from '../../types.js';
import { AppLogger } from '../../../logger.js';
import {
  ReadClassTool,
  ReadMethodTool,
  ReadFunctionTool,
  ReadFileTool,
  CodeToolResult,
} from '../tools/langchain-tools.js';
import {
  ANALYZE_ERROR_AND_SUGGEST_FIX,
  DETERMINE_DEFECT_TYPE,
} from '../node-names.js';

/**
 * Node responsible for executing tool calls requested by the LLM to gather additional context.
 * This node serves both the defect type determination and fix suggestion paths within the graph.
 * It uses the `state.lastParsedResponseType` ('defect' or 'fix') to determine which analysis
 * path requested the tools and routes the flow back accordingly after collecting context.
 * Supports multiple tool types (read_class, read_method, read_function, read_file).
 */
export class GetAdditionalContextToolsNode implements INode {
  constructor(
    private readClassTool: ReadClassTool,
    private readMethodTool: ReadMethodTool,
    private readFunctionTool: ReadFunctionTool,
    private readFileTool: ReadFileTool,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Execute the requested tool calls and gather their results
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    if (!state.requestedToolCalls?.length) {
      this.logger.warn(
        'No tool calls requested, determining next step based on current path',
      );
      return {
        next: this.getNextNode(state),
        requestedToolCalls: undefined,
      };
    }

    const results: string[] = [];
    const errors: string[] = [];

    // Process each requested tool call
    for (const toolCall of state.requestedToolCalls) {
      try {
        const result = await this.executeToolCall(toolCall);

        if (result.error) {
          errors.push(`Tool ${toolCall.name} error: ${result.error}`);
          continue;
        }

        if (result.code) {
          results.push(result.code);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error occurred';
        errors.push(`Failed to execute tool ${toolCall.name}: ${errorMessage}`);
      }
    }

    // Update state with results and/or errors
    const additionalContext = [...(state.additionalContext || [])];

    if (results.length) {
      additionalContext.push(...results);
    }

    if (errors.length) {
      additionalContext.push('Tool execution errors:', ...errors);
    }

    return {
      additionalContext,
      next: this.getNextNode(state),
      requestedToolCalls: undefined, // Clear the requests after processing
    };
  }

  /**
   * Execute a specific tool call based on the tool name
   */
  /**
   * Determines the next node based on current analysis path
   */
  private validateToolArguments(
    toolName: string,
    args: Record<string, unknown>,
  ): string | null {
    if (!args) {
      return 'No arguments provided';
    }

    switch (toolName) {
      case 'read_class':
        if (typeof args.class_name !== 'string' || !args.class_name.trim()) {
          return 'Missing or invalid class_name';
        }
        break;
      case 'read_method':
        if (typeof args.class_name !== 'string' || !args.class_name.trim()) {
          return 'Missing or invalid class_name';
        }
        if (typeof args.method_name !== 'string' || !args.method_name.trim()) {
          return 'Missing or invalid method_name';
        }
        break;
      case 'read_function':
        if (
          typeof args.function_name !== 'string' ||
          !args.function_name.trim()
        ) {
          return 'Missing or invalid function_name';
        }
        break;
      case 'read_file':
        if (typeof args.file_path !== 'string' || !args.file_path.trim()) {
          return 'Missing or invalid file_path';
        }
        break;
    }

    return null;
  }

  private getNextNode(state: AgentState): AnalysisNodeName {
    // Use explicit lastParsedResponseType to determine the path
    switch (state.lastParsedResponseType) {
      case 'fix':
        return ANALYZE_ERROR_AND_SUGGEST_FIX;
      case 'defect':
        return DETERMINE_DEFECT_TYPE;
      default:
        // Fallback for safety
        return state.fixSuggestion || state.fixConfidence ?
          ANALYZE_ERROR_AND_SUGGEST_FIX :
          DETERMINE_DEFECT_TYPE;
    }
  }

  private async executeToolCall(toolCall: ToolCall): Promise<CodeToolResult> {
    const { name, args } = toolCall;

    // Validate tool arguments before execution
    const validationError = this.validateToolArguments(name, args);
    if (validationError) {
      this.logger.warn(
        `Skipping tool call '${name}' due to invalid arguments: ${validationError}`,
      );
      return {
        code: '',
        error: `Skipped: ${validationError}`,
      };
    }

    switch (name) {
      case 'read_class':
        return await this.readClassTool._call(args);
      case 'read_method':
        return await this.readMethodTool._call(args);
      case 'read_function':
        return await this.readFunctionTool._call(args);
      case 'read_file':
        return await this.readFileTool._call(args);
      default:
        return {
          code: '',
          error: `Unknown tool: ${name}`,
        };
    }
  }
}
