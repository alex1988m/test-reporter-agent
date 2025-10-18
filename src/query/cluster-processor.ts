import { AgentState } from './types.js';
import { ClusterProcessingError } from '../errors.js';
import { CompiledStateGraph } from '@langchain/langgraph';

export class ClusterProcessor {
  constructor(
    private agent: CompiledStateGraph<AgentState, Partial<AgentState>, string>,
  ) {}

  async processCluster(
    launchId: string,
    clusterId: string,
  ): Promise<AgentState> {
    try {
      // Initialize base state with required properties
      const initialState: AgentState = {
        launchId,
        clusterId,
        errorStack: '',
      };

      const agentState = await this.agent.invoke(initialState);

      if (!agentState.finalReport) {
        throw new ClusterProcessingError(
          clusterId,
          'Pipeline execution failed to produce required results',
        );
      }

      // Ensure all required properties are present
      return {
        ...initialState,
        ...agentState,
      } as AgentState;
    } catch (error) {
      const message = `Cluster processing failed: ${error instanceof Error ? error.message : String(error)}`;
      const errorStack = error instanceof Error ? error.stack : '';
      
      // Create error state that matches AgentState interface
      return {
        errorStack: errorStack || '',
        launchId,
        clusterId,
        error: message,
      } as AgentState;
    }
  }
}
