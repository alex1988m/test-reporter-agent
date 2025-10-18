import { Config } from '../../../config/config.js';
import { INode, AgentState, AnalysisNodeName } from '../../types.js';
import {
  RETRY_CHECK_DEFECT_TYPE,
  TOOL_CALL_CHECK_DEFECT_TYPE,
  ANALYZE_ERROR_AND_SUGGEST_FIX,
  CREATE_FINAL_REPORT,
} from '../node-names.js';

/**
 * Node that checks remaining retries for defect type determination.
 * Routes flow based on remaining retry count.
 */
export class RetryCheckDefectTypeNode implements INode {
  constructor(private readonly config: Config) {}

  getName(): string {
    return RETRY_CHECK_DEFECT_TYPE;
  }

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const analysis = this.config.get('analysis');
    const maxLLMInteractions = analysis.maxLLMInteractions;
    const currentRetries = state.retriesRemaining?.defectType ?? maxLLMInteractions;
    const fixSuggestionRetries =
      state.retriesRemaining?.fixSuggestion ?? maxLLMInteractions;

    const maxRetriesReached = currentRetries <= 0;
    const hasLowConfidence = state.errorTypeConfidence &&
      state.errorTypeConfidence < analysis.typeConfidenceThreshold;

    if (maxRetriesReached && hasLowConfidence) {
      return {
        next: CREATE_FINAL_REPORT as AnalysisNodeName,
      };
    }

    if (!maxRetriesReached) {
      return {
        retriesRemaining: {
          defectType: currentRetries - 1,
          fixSuggestion: fixSuggestionRetries,
        },
        next: TOOL_CALL_CHECK_DEFECT_TYPE as AnalysisNodeName,
      };
    }

    return {
      next: ANALYZE_ERROR_AND_SUGGEST_FIX as AnalysisNodeName,
    };
  }
}
