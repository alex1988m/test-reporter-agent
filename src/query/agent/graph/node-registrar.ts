import { StateGraph } from '@langchain/langgraph';
import { AgentState, INode } from '../../types.js';
import * as NodeNames from '../node-names.js';

export interface AgentNodeImplementations {
  getRpDataNode: INode;
  getInitialContextNode: INode;
  errorTypeKnownNode: INode;
  assessFlakinessNode: INode;
  determineDefectTypeNode: INode;
  retryCheckDefectTypeNode: INode;
  toolCallCheckDefectTypeNode: INode;
  getAdditionalContextToolsNode: INode;
  analyzeErrorAndSuggestFixNode: INode;
  errorHandlerNode: INode;
  fixConfidenceCheckNode: INode;
  retryCheckFixSuggestionNode: INode;
  toolCallCheckFixSuggestionNode: INode;
  createFinalReportNode: INode;
  typeConfidenceCheckNode: INode;
}

export class NodeRegistrar {
  constructor(private nodes: AgentNodeImplementations) {}

  registerNodes(workflow: StateGraph<AgentState>): void {
    workflow.addNode(NodeNames.GET_RP_DATA, (state: AgentState) =>
      this.nodes.getRpDataNode.execute(state),
    );
    workflow.addNode(NodeNames.GET_INITIAL_CONTEXT, (state: AgentState) =>
      this.nodes.getInitialContextNode.execute(state),
    );
    workflow.addNode(NodeNames.ERROR_TYPE_KNOWN, (state: AgentState) =>
      this.nodes.errorTypeKnownNode.execute(state),
    );
    workflow.addNode(NodeNames.ASSESS_FLAKINESS, (state: AgentState) =>
      this.nodes.assessFlakinessNode.execute(state),
    );
    workflow.addNode(NodeNames.DETERMINE_DEFECT_TYPE, (state: AgentState) =>
      this.nodes.determineDefectTypeNode.execute(state),
    );
    workflow.addNode(NodeNames.RETRY_CHECK_DEFECT_TYPE, (state: AgentState) =>
      this.nodes.retryCheckDefectTypeNode.execute(state),
    );
    workflow.addNode(
      NodeNames.TOOL_CALL_CHECK_DEFECT_TYPE,
      (state: AgentState) =>
        this.nodes.toolCallCheckDefectTypeNode.execute(state),
    );
    workflow.addNode(
      NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS,
      (state: AgentState) =>
        this.nodes.getAdditionalContextToolsNode.execute(state),
    );
    workflow.addNode(
      NodeNames.ANALYZE_ERROR_AND_SUGGEST_FIX,
      (state: AgentState) =>
        this.nodes.analyzeErrorAndSuggestFixNode.execute(state),
    );
    workflow.addNode(NodeNames.ERROR_HANDLER, (state: AgentState) =>
      this.nodes.errorHandlerNode.execute(state),
    );

    // Add new fix suggestion path nodes
    workflow.addNode(NodeNames.FIX_CONFIDENCE_CHECK, (state: AgentState) =>
      this.nodes.fixConfidenceCheckNode.execute(state),
    );
    workflow.addNode(
      NodeNames.RETRY_CHECK_FIX_SUGGESTION,
      (state: AgentState) =>
        this.nodes.retryCheckFixSuggestionNode.execute(state),
    );
    workflow.addNode(
      NodeNames.TOOL_CALL_CHECK_FIX_SUGGESTION,
      (state: AgentState) =>
        this.nodes.toolCallCheckFixSuggestionNode.execute(state),
    );
    // Re-use GetAdditionalContextToolsNode implementation for the fix path
    workflow.addNode(
      NodeNames.GET_ADDITIONAL_CONTEXT_TOOLS_FIX,
      (state: AgentState) =>
        this.nodes.getAdditionalContextToolsNode.execute(state),
    );
    // Add the final report node using injected instance
    workflow.addNode(NodeNames.CREATE_FINAL_REPORT, (state: AgentState) =>
      this.nodes.createFinalReportNode.execute(state),
    );

    // Add the new TypeConfidenceCheckNode
    workflow.addNode(NodeNames.TYPE_CONFIDENCE_CHECK, (state: AgentState) =>
      this.nodes.typeConfidenceCheckNode.execute(state),
    );
  }
}
