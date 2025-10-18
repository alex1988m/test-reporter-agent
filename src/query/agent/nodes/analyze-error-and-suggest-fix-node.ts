import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage, AIMessage } from '@langchain/core/messages';
import { AgentState, INode } from '../../types.js';
import { FixSuggestionAgentPrompt } from '../../prompts/fix-suggestion-agent-prompt.js';
import { FIX_CONFIDENCE_CHECK, ERROR_HANDLER } from '../node-names.js';
import {
  fixSuggestionParser,
  FixSuggestionOutput,
} from '../parsers/fix-suggestion-output-parser.js';
import { AppLogger } from '../../../logger.js';
import { PromptContextFormatter } from '../../utils/prompt-context-formatter.js';

/**
 * Analyzes the error context and uses an LLM to suggest a potential fix.
 */
export class AnalyzeErrorAndSuggestFixNode implements INode {
  constructor(
    private readonly logger: AppLogger,
    private readonly chatModel: ChatOpenAI,
    private readonly promptTemplate: FixSuggestionAgentPrompt,
  ) {}

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    try {
      const {
        errorStack,
        initialContext,
        additionalContext,
        errorType,
        granularErrorType,
        isFlaky,
        errorTypeConfidence,
        testName,
        suiteName,
        issueComment,
        errorTypeRationale,
      } = state;

      // Ensure required state variables are present
      if (!errorStack || !initialContext) {
        const msg = `Missing required state: errorStack(${!!errorStack}) or initialContext(${!!initialContext})`;
        this.logger.error(
          {
            component: 'AnalyzeErrorAndSuggestFixNode',
            clusterId: state.clusterId,
          },
          msg,
        );
        throw new Error(msg);
      }

      const formattedInitialContext = PromptContextFormatter.formatInitialContext(initialContext);
      const formattedAdditionalContext = PromptContextFormatter.formatAdditionalContext(additionalContext);

      const promptInputData = {
        errorStack,
        initialContext: formattedInitialContext,
        additionalContext: formattedAdditionalContext,
        errorType: errorType ?? 'Unknown',
        granularErrorType: granularErrorType ?? 'Unknown',
        errorTypeConfidence: errorTypeConfidence ?? 0,
        testName: testName ?? 'Unknown Test',
        suiteName: suiteName ?? 'Unknown Suite',
        isFlaky: isFlaky ?? false,
        issueComment: issueComment || '',
        errorTypeRationale: errorTypeRationale || '',
        previousFixSuggestionLowConfidenceReason: state.fixSuggestionLowConfidenceReason || '',
      };

      const promptString = await this.promptTemplate.format(promptInputData);

      const humanMessage = new HumanMessage(promptString);
      const messages = [humanMessage]; // Only use current message to optimize context

      const rawResponse = await this.chatModel.invoke(messages);

      let validatedResponse: FixSuggestionOutput;
      try {
        validatedResponse = await fixSuggestionParser.parse(
          rawResponse.content as string,
        );
      } catch (parserError) {
        this.logger.error(
          {
            component: 'AnalyzeErrorAndSuggestFixNode',
            clusterId: state.clusterId,
            err: (parserError as Error).message,
          },
          'Failed to parse/validate LLM response',
        );
        throw parserError;
      }

      const result: Partial<AgentState> = {
        next: FIX_CONFIDENCE_CHECK,
        lastParsedResponseType: 'fix',
        fixConfidence: validatedResponse.fixConfidence,
        testPurpose: validatedResponse.testPurpose,
        primaryFailureCause: validatedResponse.root_cause,
        preventionStrategy: validatedResponse.prevention_strategy,
      };

      if (validatedResponse.action === 'provide_fix') {
        Object.assign(result, {
          fixSuggestion: validatedResponse.fix_suggestion.fix_description,
          fixTarget: validatedResponse.fix_suggestion.target,
          fixNature: validatedResponse.fix_suggestion.nature,
          fixRationale: validatedResponse.fix_suggestion.fixRationale,
          codeChanges: validatedResponse.fix_suggestion.code_changes,
          requestedToolCalls: undefined,
          fixSuggestionLowConfidenceReason: undefined,
        });
      } else {
        Object.assign(result, {
          requestedToolCalls: validatedResponse.tool_calls,
          fixSuggestion: undefined,
          fixTarget: undefined,
          fixNature: undefined,
          fixRationale: undefined,
          codeChanges: undefined,
          fixSuggestionLowConfidenceReason: validatedResponse.lowConfidenceReason,
        });
      }

      return result;
    } catch (error) {
      this.logger.error(
        {
          component: 'AnalyzeErrorAndSuggestFixNode',
          clusterId: state.clusterId,
        },
        'Error during analysis',
      );
      return {
        error: error instanceof Error ? error.message : String(error),
        next: ERROR_HANDLER,
      };
    }
  }
}
