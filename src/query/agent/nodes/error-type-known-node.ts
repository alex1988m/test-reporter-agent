import { Config } from '../../../config/config.js';
import { AgentState, INode } from '../../types.js';
import {
  ANALYZE_ERROR_AND_SUGGEST_FIX,
  ASSESS_FLAKINESS,
} from '../node-names.js';

/**
 * Node to check if the error type is already known with sufficient confidence.
 * Implements the "Error Type Known?" decision point (Node 4) from the plan.
 */
export class ErrorTypeKnownNode implements INode {
  constructor(private config: Config) {}

  /**
   * Executes the node's logic.
   * Checks if state.errorType is defined and confidence meets the threshold.
   * Sets the 'next' state property to guide the graph flow.
   * @param state The current agent state.
   * @returns A partial state update with the 'next' field set.
   */
  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const threshold = this.config.get('analysis').typeConfidenceThreshold;
    const isKnown =
      state.errorType &&
      state.errorType !== this.config.get('analysis').defaultDefectCategory && // Ensure it's not the default
      (state.errorTypeConfidence ?? 0) >= threshold;

    const nextNode = isKnown ? ANALYZE_ERROR_AND_SUGGEST_FIX : ASSESS_FLAKINESS;

    return {
      next: nextNode,
    };
  }
}
