import { AppLogger } from '../logger.js';
import { Config } from '../config/config.js';
import { ILlmClient, ClientRole } from '../models/llm/types.js';
import { ManagerSummaryPrompt } from './prompts/manager-summary-prompt.js';
import { managerLlmParser, ManagerLlmOutput } from './parsers/manager-summary-parser.js';
import type { IMultiLaunchSummaryGenerator, IndividualLaunchResult } from './types.js';

export class MultiLaunchSummaryGenerator implements IMultiLaunchSummaryGenerator {
  private readonly logger: AppLogger;
  private readonly llmClient: ILlmClient;
  private readonly config: Config;
  private readonly promptGenerator: ManagerSummaryPrompt;

  constructor(
    logger: AppLogger,
    llmClient: ILlmClient,
    config: Config,
    promptGenerator: ManagerSummaryPrompt,
  ) {
    this.logger = logger.child({ context: 'MultiLaunchSummaryGenerator' });
    this.llmClient = llmClient;
    this.config = config;
    this.promptGenerator = promptGenerator;
  }

  async generate(launchSummaries: IndividualLaunchResult[]): Promise<ManagerLlmOutput> {
    this.logger.info(`Starting generation of multi-launch manager report for ${launchSummaries.length} launches.`);

    const validSummaries = launchSummaries.filter(
      s => s.status === 'success' && s.conciseSummary && s.conciseSummary !== 'Processing failed for this launch.'
    );

    if (validSummaries.length === 0) {
      this.logger.warn('No valid launch summaries provided for manager report. Returning fallback summary data.');
      return {
        overallSummary: 'No valid launch data was available to generate an automated manager report. Please review individual launch details if any were processed.',
      };
    }

    try {
      const systemPromptString = this.promptGenerator.generateSystemPrompt();
      const userPromptString = this.promptGenerator.generateUserPrompt(validSummaries);

      const messages = [
        { role: 'system' as ClientRole, content: systemPromptString },
        { role: 'user' as ClientRole, content: userPromptString },
      ];
      
      const llmResponse = await this.llmClient.chat(messages);
      const parsedLlmOutput: ManagerLlmOutput = await managerLlmParser.parse(llmResponse);
      
      this.logger.info('Successfully generated and parsed multi-launch manager summary from LLM.');
      return parsedLlmOutput;

    } catch (error) {
      this.logger.error('Error generating multi-launch manager report from LLM:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        overallSummary: `Failed to generate automated manager summary due to an error: ${errorMessage}. Please review individual launch details.`,
      };
    }
  }
}