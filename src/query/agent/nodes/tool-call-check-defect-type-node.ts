import { INode, AgentState, AnalysisNodeName } from '../../types.js';
import {
  GET_ADDITIONAL_CONTEXT_TOOLS,
  DETERMINE_DEFECT_TYPE,
} from '../node-names.js';

/**
 * Placeholder node that checks if LLM requested a tool call
 * for defect type determination.
 */
export class ToolCallCheckDefectTypeNode implements INode {
  /**
   * Checks if the previous LLM response (parsed by ProcessLlmResponseNode)
   * requested tool calls. Routes to tool execution or back to defect determination.
   * @param state The current agent state, expected to have `requestedToolCalls` populated.
   * @returns A partial state update with the 'next' node determined.
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const hasToolCalls =
      state.requestedToolCalls && state.requestedToolCalls.length > 0;

    if (hasToolCalls) {
      return { next: GET_ADDITIONAL_CONTEXT_TOOLS };
    } else {
      // This path is taken when confidence was low, retries remain, but no tool was requested.
      return { next: DETERMINE_DEFECT_TYPE };
    }
  }
}
