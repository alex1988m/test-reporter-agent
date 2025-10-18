import { ChatOpenAI } from '@langchain/openai';
import { DetermineDefectTypePrompt } from '../../prompts/determine-defect-type-prompt.js';
import {
  AgentState,
  INode,
  InitialContext,
  ReportPortalDefectCategory,
} from '../../types.js';
import { PromptContextFormatter } from '../../utils/prompt-context-formatter.js';
import { TYPE_CONFIDENCE_CHECK, ERROR_HANDLER } from '../node-names.js';
import { AIMessage } from '@langchain/core/messages';
import {
  defectTypeParser,
  DefectTypeOutput,
} from '../parsers/defect-type-parser.js';
import { AppLogger } from '../../../logger.js';

/**
 * Node responsible for determining the defect type using an LLM.
 * Follows the single responsibility principle by focusing solely on defect type classification.
 */
export class DetermineDefectTypeNode implements INode {
  constructor(
    private readonly logger: AppLogger,
    private chatModel: ChatOpenAI,
    private prompt: DetermineDefectTypePrompt,
  ) {}

  /**
   * Formats the additional context array into a markdown-formatted string
   * @param contexts Array of context strings to format
   * @returns Formatted string with numbered items in code blocks
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    try {
      const formattedInitialContext = PromptContextFormatter.formatInitialContext(
        state.initialContext || {
          testContext: undefined,
          servicesContext: [],
        }
      );
      const formattedAdditionalContext = PromptContextFormatter.formatAdditionalContext(
        state.additionalContext || []
      );

      const promptInputData = {
        suiteName: state.suiteName || 'Unknown Suite',
        testName: state.testName || 'Unknown Test',
        errorStack: state.errorStack || 'No error stack provided',
        isFlaky: state.isFlaky || false,
        initialContext: formattedInitialContext,
        additionalContext: formattedAdditionalContext,
        previousLowConfidenceReason: state.defectTypeLowConfidenceReason || '',
      };

      const promptContent = await this.prompt.format(promptInputData);

      const rawResponse = await this.chatModel.invoke(promptContent);

      let validatedResponse: DefectTypeOutput;
      try {
        // defectTypeParser.parse handles extracting JSON from potential markdown fences and validation
        validatedResponse = await defectTypeParser.parse(
          rawResponse.content as string,
        );
      } catch (parserError) {
        this.logger.error(
          {
            component: 'DetermineDefectTypeNode',
            clusterId: state.clusterId,
            err: parserError,
          },
          'Failed to parse/validate LLM response',
        );
        throw new Error(
          `Failed to parse/validate LLM response. Raw content: ${rawResponse.content}`,
        );
      }

      // Create system message summarizing the validated output
      const result: Partial<AgentState> = {
        errorTypeConfidence: validatedResponse.errorTypeConfidence,
        lastParsedResponseType: 'defect',
        next: TYPE_CONFIDENCE_CHECK,
      };

      if (validatedResponse.action === 'classify') {
        Object.assign(result, {
          granularErrorType: validatedResponse.granularErrorType,
          errorType: validatedResponse.errorType,
          errorTypeRationale: validatedResponse.errorTypeRationale,
          requestedToolCalls: undefined,
          defectTypeLowConfidenceReason: undefined,
        });
      } else {
        Object.assign(result, {
          requestedToolCalls: validatedResponse.tool_calls,
          defectTypeLowConfidenceReason: validatedResponse.lowConfidenceReason,
        });
      }

      return result;
    } catch (error) {
      this.logger.error(
        {
          component: 'DetermineDefectTypeNode',
          clusterId: state.clusterId,
          err: error,
        },
        'Error determining defect type',
      );
      return {
        error:
          error instanceof Error
            ? error.message
            : 'Unknown error in DetermineDefectTypeNode',
        next: ERROR_HANDLER,
      };
    }
  }
}
