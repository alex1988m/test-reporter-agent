import { AgentState, AnalysisNodeName } from '../../types.js';
import {
  GET_ADDITIONAL_CONTEXT_TOOLS_FIX,
  ANALYZE_ERROR_AND_SUGGEST_FIX,
} from '../node-names.js';

export class ToolCallCheckFixSuggestionNode {
  /**
   * Checks if the LLM requested tool calls after a low-confidence fix suggestion.
   * Routes to fetch tool context if calls exist, otherwise routes back to analysis.
   * @param state The current agent state.
   * @returns A partial state update with the next node determination.
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const requestedToolCalls = state.requestedToolCalls;

    let nextNode: AnalysisNodeName;

    if (requestedToolCalls && requestedToolCalls.length > 0) {
      // TODO: Add '__get_additional_context_tools_fix__' to AnalysisNodeName type
      nextNode = GET_ADDITIONAL_CONTEXT_TOOLS_FIX;
    } else {
      nextNode = ANALYZE_ERROR_AND_SUGGEST_FIX; // This should already be in AnalysisNodeName
    }

    return {
      next: nextNode,
    };
  }
}
