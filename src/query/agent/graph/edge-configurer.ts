import { StateGraph, END } from '@langchain/langgraph';
import { AgentState, AnalysisNodeName } from '../../types.js';
import * as NodeNames from '../node-names.js';
import { AppLogger } from '../../../logger.js';

export class EdgeConfigurer {
  private readonly logger: AppLogger;

  /**
   * Selector that uses the state.next value set by nodes
   */
  private nextNodeSelector(state: AgentState): Promise<AnalysisNodeName> {
    if (!state.next) {
      throw new Error('No next node specified in state');
    }
    return Promise.resolve(state.next);
  }
  constructor(logger: AppLogger) {
    this.logger = logger;
  }

  /**
   * Type-safe wrapper for workflow.addEdge that uses AnalysisNodeNames
   * Note: as any casts are required for LangGraph library compatibility
   */
  private _addEdge(
    workflow: StateGraph<AgentState>,
    fromNode: AnalysisNodeName,
    toNode: AnalysisNodeName,
  ): void {
    workflow.addEdge(fromNode as any, toNode as any);
  }

  /**
   * Type-safe wrapper for workflow.addConditionalEdges that uses AnalysisNodeNames
   * Note: as any casts are required for LangGraph library compatibility
   */
  private _addConditionalEdges(
    workflow: StateGraph<AgentState>,
    fromNode: AnalysisNodeName,
    selector: (state: AgentState) => Promise<AnalysisNodeName>,
    mapping: { [key in AnalysisNodeName]?: AnalysisNodeName },
  ): void {
    workflow.addConditionalEdges(
      fromNode as any,
      selector as any,
      mapping as any,
    );
  }

  configureEdges(workflow: StateGraph<AgentState>): void {
    // Entry point edges
    this._addConditionalEdges(
      workflow,
      NodeNames.GET_RP_DATA,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.GET_INITIAL_CONTEXT]: NodeNames.GET_INITIAL_CONTEXT,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    this._addConditionalEdges(
      workflow,
      NodeNames.GET_INITIAL_CONTEXT,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.ERROR_TYPE_KNOWN]: NodeNames.ERROR_TYPE_KNOWN,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    this._addConditionalEdges(
      workflow,
      NodeNames.ERROR_TYPE_KNOWN,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX]:
          NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX,
        [NodeNames.ASSESS_FLAKINESS]: NodeNames.ASSESS_FLAKINESS,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    this._addConditionalEdges(
      workflow,
      NodeNames.ASSESS_FLAKINESS,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.DETERMINE_DEFECT_TYPE]: NodeNames.DETERMINE_DEFECT_TYPE,
        [NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX]:
          NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Add direct edge from determine_defect_type to type confidence check
    this._addConditionalEdges(
      workflow,
      NodeNames.DETERMINE_DEFECT_TYPE,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.TYPE_CONFIDENCE_CHECK]: NodeNames.TYPE_CONFIDENCE_CHECK,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Add conditional edges FROM the new type confidence check node
    this._addConditionalEdges(
      workflow,
      NodeNames.TYPE_CONFIDENCE_CHECK,
      this.nextNodeSelector.bind(this), // This node sets state.next internally
      {
        [NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX]:
          NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX, // Confidence high enough
        [NodeNames.RETRY_CHECK_DEFECT_TYPE]: NodeNames.RETRY_CHECK_DEFECT_TYPE, // Confidence too low
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Add conditional edges for DEFECT TYPE retry check
    this._addConditionalEdges(
      workflow,
      NodeNames.RETRY_CHECK_DEFECT_TYPE,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.TOOL_CALL_CHECK_DEFECT_TYPE]:
          NodeNames.TOOL_CALL_CHECK_DEFECT_TYPE, // Retries remaining
        [NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX]:
          NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX, // No retries left with high confidence
        [NodeNames.CREATE_FINAL_REPORT]: NodeNames.CREATE_FINAL_REPORT, // No retries left with low confidence
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Add conditional edges for DEFECT TYPE tool call check
    this._addConditionalEdges(
      workflow,
      NodeNames.TOOL_CALL_CHECK_DEFECT_TYPE,
      this.nextNodeSelector.bind(this), // This node sets state.next
      {
        [NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS]:
          NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS, // Tools requested
        [NodeNames.DETERMINE_DEFECT_TYPE]: NodeNames.DETERMINE_DEFECT_TYPE, // No tools requested, retry determination
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Add edge from DEFECT TYPE tools context back to defect type determination
    this._addConditionalEdges(
      workflow,
      NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS,
      this.nextNodeSelector.bind(this), // This node sets state.next
      {
        [NodeNames.DETERMINE_DEFECT_TYPE]: NodeNames.DETERMINE_DEFECT_TYPE,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Direct edge from analyze_error_and_suggest_fix to fix confidence check
    this._addConditionalEdges(
      workflow,
      NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.FIX_CONFIDENCE_CHECK]: NodeNames.FIX_CONFIDENCE_CHECK,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // --- New Fix Suggestion Path Edges ---

    // Conditional edges for FIX SUGGESTION confidence check
    this._addConditionalEdges(
      workflow,
      NodeNames.FIX_CONFIDENCE_CHECK,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.CREATE_FINAL_REPORT]: NodeNames.CREATE_FINAL_REPORT, // Confidence high enough
        [NodeNames.RETRY_CHECK_FIX_SUGGESTION]:
          NodeNames.RETRY_CHECK_FIX_SUGGESTION, // Confidence too low
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
      },
    );

    // Conditional edges for FIX SUGGESTION retry check
    this._addConditionalEdges(
      workflow,
      NodeNames.RETRY_CHECK_FIX_SUGGESTION,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.TOOL_CALL_CHECK_FIX_SUGGESTION]:
          NodeNames.TOOL_CALL_CHECK_FIX_SUGGESTION, // Retries remaining
        [NodeNames.CREATE_FINAL_REPORT]: NodeNames.CREATE_FINAL_REPORT, // No retries left
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Conditional edges for FIX SUGGESTION tool call check
    this._addConditionalEdges(
      workflow,
      NodeNames.TOOL_CALL_CHECK_FIX_SUGGESTION,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS_FIX]:
          NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS_FIX,
        [NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX]:
          NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Edge from FIX SUGGESTION tool context gathering back to analysis/suggestion node
    this._addConditionalEdges(
      workflow,
      NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS_FIX,
      this.nextNodeSelector.bind(this),
      {
        [NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX]:
          NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX,
        [NodeNames.ERROR_HANDLER]: NodeNames.ERROR_HANDLER,
        [END]: END,
      },
    );

    // Final report node always goes to END
    this._addEdge(workflow, NodeNames.CREATE_FINAL_REPORT, END);

    // Error handler node always goes to END
    this._addEdge(workflow, NodeNames.ERROR_HANDLER, END);
  }
}
