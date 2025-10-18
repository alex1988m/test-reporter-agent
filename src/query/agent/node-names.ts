import type { AnalysisNodeName } from '../types.js';

/**
 * Constants for LangGraph node names to replace hardcoded strings
 * These match the AnalysisNodeName type in src/query/types.ts
 */

export const GET_RP_DATA: AnalysisNodeName = '__get_rp_data__';
export const GET_INITIAL_CONTEXT: AnalysisNodeName = '__get_initial_context__';
export const ERROR_TYPE_KNOWN: AnalysisNodeName = '__error_type_known__';
export const ASSESS_FLAKINESS: AnalysisNodeName = '__assess_flakiness__';
export const RETRY_CHECK_FIX_SUGGESTION: AnalysisNodeName =
  '__retry_check_fix_suggestion__';
export const TOOL_CALL_CHECK_FIX_SUGGESTION: AnalysisNodeName =
  '__tool_call_check_fix_suggestion__';
export const GET_ADDITIONAL_CONTEXT_TOOLS_FIX: AnalysisNodeName =
  '__get_additional_context_tools_fix__';
export const ANALYZE_ERROR_AND_SUGGEST_FIX: AnalysisNodeName =
  '__analyze_error_and_suggest_fix__';
export const CREATE_FINAL_REPORT: AnalysisNodeName = '__create_final_report__';
export const ERROR_HANDLER: AnalysisNodeName = '__error_handler__';
export const DETERMINE_DEFECT_TYPE: AnalysisNodeName =
  '__determine_defect_type__';
export const RETRY_CHECK_DEFECT_TYPE: AnalysisNodeName =
  '__retry_check_defect_type__';
export const TOOL_CALL_CHECK_DEFECT_TYPE: AnalysisNodeName =
  '__tool_call_check_defect_type__';
export const GET_ADDITIONAL_CONTEXT_TOOLS: AnalysisNodeName =
  '__get_additional_context_tools__';
export const TYPE_CONFIDENCE_CHECK: AnalysisNodeName =
  '__type_confidence_check__';
export const FIX_CONFIDENCE_CHECK: AnalysisNodeName =
  '__fix_confidence_check__';
