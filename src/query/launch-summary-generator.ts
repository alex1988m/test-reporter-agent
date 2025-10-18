import { AppError } from '../errors.js';
import { ClientRole, ILlmClient } from '../models/llm/types.js';
import { LaunchDetails, ReportPortalClient } from '../rp/client.js';
import {
  SummaryExpertPrompt,
  LaunchOverallStats,
} from './prompts/summary-expert-prompt.js';
import { AgentState } from './types.js';
import { AppLogger } from '../logger.js';
import {
  launchSummaryParser,
  LaunchSummaryOutput,
} from './parsers/launch-summary-parser.js';

export class LaunchSummaryGenerator {
  constructor(
    private readonly llm: ILlmClient,
    private readonly summaryExpertPrompt: SummaryExpertPrompt,
    private readonly rpClient: ReportPortalClient,
    private readonly logger: AppLogger,
  ) {}

  private cleanLlmResponse(response: string): string {
    if (typeof response !== 'string') {
      return response;
    }

    const trimmedResponse = response.trim();

    // Регулярное выражение для поиска JSON внутри ```json ... ``` или ``` ... ```
    const jsonRegex = /^```(?:json)?\s*([\s\S]*?)\s*```$/;
    const match = trimmedResponse.match(jsonRegex);

    if (match && match[1]) {
      return match[1].trim();
    }

    return trimmedResponse;
  }

  public async generate(
    agentStates: AgentState[],
    launchDetails?: LaunchDetails,
  ): Promise<LaunchSummaryOutput> {
    try {
      if (!agentStates.length) {
        throw new AppError(
          'No agent states provided for summary generation',
          'LAUNCH_SUMMARY_ERROR',
          { context: 'Empty agent states array' },
        );
      }

      const systemPromptString =
        this.summaryExpertPrompt.generateSystemPrompt();
      const userPromptString = this.summaryExpertPrompt.generateUserPrompt(
        agentStates,
        launchDetails,
      );

      const messages = [
        { role: 'system' as ClientRole, content: systemPromptString },
        { role: 'user' as ClientRole, content: userPromptString },
      ];

      let llmResponse: string | undefined;
      try {
        llmResponse = await this.llm.chat(messages);
        const cleanedLlmResponse = this.cleanLlmResponse(llmResponse);
        const result = await launchSummaryParser.parse(cleanedLlmResponse);
        return result;
      } catch (error: any) {
        this.logger.error('Error parsing LLM response for launch summary.', {
          originalResponse: llmResponse,
          cleanedAttempt:
            typeof llmResponse === 'string'
              ? this.cleanLlmResponse(llmResponse)
              : 'N/A',
          errorMessage: error.message,
          errorStack: error.stack,
          llmOutputFromError: error.llmOutput, // Langchain парсеры часто добавляют это поле
        });
        throw new AppError(
          `Failed to parse launch summary from LLM. Raw Error: ${error.message}`,
          'LAUNCH_SUMMARY_ERROR',
          { cause: error, originalLlmResponse: llmResponse },
        );
      }
    } catch (error) {
      if (!(error instanceof AppError) || !error.cause) {
        this.logger.error('Error in LaunchSummaryGenerator.generate:', error);
      }
      throw error;
    }
  }
}
