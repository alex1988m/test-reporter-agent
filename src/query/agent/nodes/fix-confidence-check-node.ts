import { Config } from '../../../config/config.js';
import { AgentState, AnalysisNodeName } from '../../types.js';
import {
  CREATE_FINAL_REPORT,
  RETRY_CHECK_FIX_SUGGESTION,
} from '../node-names.js';

export class FixConfidenceCheckNode {
  constructor(private config: Config) {}

  /**
   * Checks the confidence score of the fix suggestion against a threshold.
   * Routes to the final report if confidence is high enough, otherwise routes to retry logic.
   * @param state The current agent state.
   * @returns A partial state update with the next node determination.
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const fixConfidence = state.fixConfidence ?? 0; // Default to 0 if undefined
    const threshold = this.config.get('analysis').fixConfidenceThreshold;

    let nextNode: AnalysisNodeName;
    if (fixConfidence >= threshold) {
      nextNode = CREATE_FINAL_REPORT;
    } else {
      nextNode = RETRY_CHECK_FIX_SUGGESTION;
    }

    return {
      next: nextNode,
    };
  }
}
