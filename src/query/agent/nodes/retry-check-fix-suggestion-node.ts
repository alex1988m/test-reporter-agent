import { Config } from '../../../config/config.js';
import { TOKENS } from '../../../di/container.js';
import { AgentState, AnalysisNodeName } from '../../types.js';
import {
  TOOL_CALL_CHECK_FIX_SUGGESTION,
  CREATE_FINAL_REPORT,
} from '../node-names.js';
import { AppLogger } from '../../../logger.js';

export class RetryCheckFixSuggestionNode {
  constructor(
    private config: Config,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Checks if retries are available for the fix suggestion process.
   * Routes to the tool call check if retries remain, otherwise routes to the final report.
   * @param state The current agent state.
   * @returns A partial state update with the next node determination and updated retry count.
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    // Ensure retriesRemaining and fixSuggestion are initialized
    const initialRetries = this.config.get('analysis').maxLLMInteractions;
    const retriesRemaining = state.retriesRemaining ?? {
      defectType: initialRetries,
      fixSuggestion: initialRetries,
    };
    let currentFixRetries = retriesRemaining.fixSuggestion ?? initialRetries;

    let nextNode: AnalysisNodeName;
    const updatedRetries = { ...retriesRemaining }; // Clone to avoid direct mutation

    if (currentFixRetries > 0) {
      currentFixRetries -= 1;
      updatedRetries.fixSuggestion = currentFixRetries;
      // TODO: Add '__tool_call_check_fix_suggestion__' to AnalysisNodeName type
      nextNode = TOOL_CALL_CHECK_FIX_SUGGESTION;
    } else {
      this.logger.warn(
        `[RetryCheckFixSuggestionNode] Exhausted retries for fix suggestion. Routing to ${CREATE_FINAL_REPORT}.`,
      );
      updatedRetries.fixSuggestion = 0; // Ensure it's 0
      nextNode = CREATE_FINAL_REPORT;
    }

    return {
      retriesRemaining: updatedRetries,
      next: nextNode,
    };
  }
}
