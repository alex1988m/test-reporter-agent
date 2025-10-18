import { StateGraph, CompiledStateGraph } from '@langchain/langgraph';
import { Config } from '../../config/config.js';
import { GET_RP_DATA } from './node-names.js';
import { AgentState, INode } from '../types.js';
import { ChannelDefinition } from './graph/channel-definition.js';
import {
  NodeRegistrar,
  AgentNodeImplementations,
} from './graph/node-registrar.js';
import { EdgeConfigurer } from './graph/edge-configurer.js';
import { AppLogger } from '../../logger.js';

/**
 * Class responsible for building and configuring the LangGraph analysis agent.
 * Receives node instances via constructor injection.
 */
export class AnalysisAgent {
  private graph: CompiledStateGraph<AgentState, Partial<AgentState>, string>;

  constructor(
    private config: Config,
    private nodes: AgentNodeImplementations,
    private readonly logger: AppLogger,
  ) {
    this.graph = this.buildGraph();
  }

  private buildGraph(): CompiledStateGraph<
    AgentState,
    Partial<AgentState>,
    string
  > {
    const channelDefinition = new ChannelDefinition(this.config);
    const nodeRegistrar = new NodeRegistrar(this.nodes);
    const edgeConfigurer = new EdgeConfigurer(this.logger);

    const workflow = new StateGraph<AgentState>({
      channels: channelDefinition.getChannels(),
    });

    nodeRegistrar.registerNodes(workflow);
    edgeConfigurer.configureEdges(workflow);

    workflow.setEntryPoint(GET_RP_DATA as any);
    return workflow.compile();
  }

  /**
   * Returns the compiled LangGraph instance.
   */
  public getGraph(): CompiledStateGraph<
    AgentState,
    Partial<AgentState>,
    string
  > {
    return this.graph;
  }
}
