// src/query/agent/nodes/error-handler-node.ts
import { END } from '@langchain/langgraph';
import { AgentState, INode } from '../../types.js';
import type { AppLogger } from '../../../logger.js';

/**
 * A node that handles errors captured during agent execution.
 * It logs the error and terminates the graph gracefully.
 */
export class ErrorHandlerNode implements INode {
  constructor(private readonly logger: AppLogger) {}

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    const errorMessage =
      state.error || 'An unknown error occurred in the agent.';
    this.logger.error(`[Agent Error] Terminating execution: ${errorMessage}`);

    // Optional: Log the full state for debugging, be mindful of sensitive data
    // this.logger.debug("State at time of error:", { state });

    // Signal the graph to end
    return { next: END };
  }
}
