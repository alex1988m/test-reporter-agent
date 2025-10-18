import { END } from '@langchain/langgraph';
import { ManagerLlmOutput } from './parsers/manager-summary-parser.js';
import { TestContext, ResultChunk } from '../types/global.js';

export interface LaunchResult {
  launchId: string;
  teamName: string;
  conciseSummary: string;
}

export interface LaunchReportInput {
  launchId: string;
  teamName: string;
  launchDetails: LaunchDetails;
  agentStates: AgentState[];
  detailedSummaryData: DetailedLaunchSummaryDataSchema;
}

export interface PipelineError {
  stage: string;
  clusterId: string;
  message: string;
  stack?: string;
  launchId: string;
}

/**
 * Represents a confidence score between 0 and 1
 */
export type ConfidenceScore = number;

/**
 * Represents the possible categories for a test failure defect.
 * Maps Report Portal codes to human-readable names and includes agent-determined types.
 * @remarks
 * - ab001 → "Automation Bug" (Issue in the test script)
 * - pb001 → "Product Bug" (Issue in the application)
 * - si001 → "System Issue" (Environment/Infra issue)
 * - ti001 → "To Investigate" (Initial state)
 */
export type ReportPortalDefectCategory =
  | 'Product Bug'
  | 'Automation Bug'
  | 'System Issue'
  | 'To Investigate';

export const GRANULAR_DEFECT_CATEGORIES = [
  'API Contract Violation',
  'Authentication/Authorization Failure',
  'Configuration Issue',
  'Environment Instability',
  'Flaky',
  'Service Logic Issue',
  'Test Data Issue',
  'Test Logic Error',
  'Timeout Related',
  'Unknown',
] as const;

export type DefectCategory = (typeof GRANULAR_DEFECT_CATEGORIES)[number];

export type RunnableConfig = Record<string, unknown>;

/**
 * Type for channel reducers that update state
 */
export type StateReducer<T> = (state: AgentState, value: T) => AgentState;
export type ChannelReducer<T> = (state: any, value: T) => any;

/**
 * Common interface for all workflow nodes
 */
export interface INode {
  /**
   * Execute the node's operation on the agent state
   * @param state Current agent state
   * @param config Optional configuration for the execution
   * @returns Promise resolving to a partial state containing only modified fields
   */
  execute(
    state: AgentState,
    config?: RunnableConfig,
  ): Promise<Partial<AgentState>>;
}

/**
 * Structure for Report Portal statistics object
 */
export interface RpStatistics {
  executions: {
    total: number;
    failed: number;
    [key: string]: number; // Allow other execution statuses
  };
  defects: {
    [category: string]: {
      // e.g., "product_bug", "automation_bug"
      total: number;
      [code: string]: number; // e.g., "pb001", "ab001" - includes 'total' key
    };
  };
}

/**
 * Defines the possible names for nodes in the analysis graph, plus the END state.
 * Used for type-safe conditional edge routing.
 */
export type AnalysisNodeName =
  // Core Flow
  | '__start__'
  | '__get_rp_data__'
  | '__get_initial_context__'
  | '__error_type_known__'
  | '__assess_flakiness__'
  // Fix Suggestion Path
  | '__analyze_error_and_suggest_fix__' // Generates fix suggestion
  | '__create_final_report__'
  | '__error_handler__'
  // Defect Type Path
  | '__determine_defect_type__' // Generates defect type
  | '__retry_check_defect_type__'
  | '__tool_call_check_defect_type__'
  | '__get_additional_context_tools__' // Tool call for defect type
  | '__type_confidence_check__'
  // Fix Suggestion Path
  | '__fix_confidence_check__'
  | '__retry_check_fix_suggestion__'
  | '__tool_call_check_fix_suggestion__'
  | '__get_additional_context_tools_fix__' // Tool call for fix suggestion
  // End State
  | typeof END;

export interface InitialContext {
  /** Context extracted directly from the test failure stack trace */
  testContext?: TestContext;
  /** Context retrieved from vector DB, reranked, processed, and potentially enriched */
  servicesContext?: ResultChunk[];
}

/**
 * Represents a parsed tool call request from the LLM.
 * Adapt this structure based on your LLM's output format.
 */
export interface ToolCall {
  name: string;
  args: Record<string, any>;
  id?: string; // Optional ID if provided by the LLM
}

/**
 * Central state container for LangGraph agent workflow.
 */
export interface AgentState {
  /** Error message captured during node execution, used by ErrorHandlerNode */
  error?: string | PipelineError;

  /** Report Portal launch identifier */
  launchId: string;

  /** Report Portal cluster identifier */
  clusterId: string;

  /** Name of the failing test */
  testName?: string;

  /** Name of the test suite */
  suiteName?: string;

  /** The next node to execute in the workflow */
  next?: AnalysisNodeName;

  /** The granular defect category determined by the agent */
  granularErrorType?: DefectCategory;

  /** The high-level Report Portal defect category */
  errorType?:
    | 'Product Bug'
    | 'Automation Bug'
    | 'System Issue'
    | 'To Investigate';

  /** Granular defect classification certainty (0.0-1.0) */
  errorTypeConfidence?: number;

  /**
   * Rationale behind the granular error type classification.
   * Expected to be 1-2 concise sentences, totaling no more than 30 words.
   */
  errorTypeRationale?: string;

  /**
   * Reason for low confidence during defect type phase after tool use.
   * Expected to be 1-2 concise sentences, totaling no more than 30 words.
   */
  defectTypeLowConfidenceReason?: string;

  /**
   * Reason for low confidence during fix suggestion phase after tool use.
   * Expected to be 1-2 concise sentences, totaling no more than 30 words.
   */
  fixSuggestionLowConfidenceReason?: string;

  /** Whether the test has been identified as flaky */
  isFlaky?: boolean;

  /** Recommended resolution */
  fixSuggestion?: string;

  /** Fix recommendation certainty (0.0-1.0) */
  fixConfidence?: number;

  /** Target of the suggested fix (code to modify) */
  fixTarget?: 'Test Code' | 'Service Code' | 'External Issue';

  /** Nature of the suggested fix (type of change) */
  fixNature?: 'Fix' | 'Improvement';

  /** Type of last successfully parsed response ('defect' or 'fix') */
  lastParsedResponseType?: 'defect' | 'fix';

  /** Pre-analysis context data */
  initialContext?: InitialContext;

  /** Dynamic context collection */
  additionalContext?: string[];

  /** Parsed tool call requests from the LLM response */
  requestedToolCalls?: ToolCall[];

  /** Error recovery counters */
  retriesRemaining?: {
    defectType: number;
    fixSuggestion: number;
  };

  /** Raw error trace for debugging */
  errorStack: string;

  /** Comment associated with the issue in Report Portal */
  issueComment?: string;

  /** Statistics object from Report Portal for the error item */
  /** List of names of similar tests that failed in the same cluster */
  similarTests?: string[];

  /** Report Portal test item ID */
  testItemId?: number;

  /** Purpose of the test that failed */
  testPurpose?: string;

  /** Primary root cause of the failure */
  primaryFailureCause?: string;

  /**
   * Rationale behind the suggested fix.
   * Expected to be 1-2 concise sentences, totaling no more than 30 words.
   */
  fixRationale?: string;

  /** Strategies to prevent similar failures in future */
  preventionStrategy?: string[];

  /** Structured code changes from fix suggestion */
  codeChanges?: {
    file: string;
    changes: {
      original: string;
      updated: string;
    }[];
  }[];

  /** Final generated report content */
  finalReport?: string;
}

// Обновляем LaunchDetails, чтобы соответствовать структуре из ReportPortalClient
export interface LaunchDetails {
  id: string;
  name: string;
  number: number;
  attributes?: LaunchAttribute[];
}

export interface LaunchAttribute {
  key: string;
  value: string;
}

export interface DetailedLaunchSummaryDataSchema {
  // Поля для детализированных данных суммари
  // Будут добавлены по мере необходимости
}

/**
 * Represents the result of processing an individual launch
 */
export interface IndividualLaunchResult {
  /** Unique identifier of the processed launch */
  launchId: string;

  /** Name of the team associated with the launch */
  teamName: string;

  /** Brief summary of the launch processing results */
  conciseSummary: string;

  /** Status of the launch processing */
  status: 'success' | 'error';

  /** Error message if status is 'error' */
  error?: string;
}

/**
 * Input data structure for manager report generation
 */
export interface ManagerReportInput {
  /** Summary text generated by LLM for manager consumption */
  managerSummary: string;

  /** Array of individual launch processing results */
  processedLaunches: IndividualLaunchResult[];

  /** Total number of launches that were processed */
  totalLaunches: number;

  /** Count of successfully processed launches */
  successfulLaunches: number;

  /** Count of launches that failed during processing */
  failedLaunches: number;

  /** LLM-generated summary data */
  llmSummaryData: ManagerLlmOutput;

  /** Current date when the report was generated */
  currentDate: string;
}

/**
 * Output structure for the multi-launch processing operation
 */
export interface ProcessMultiLaunchOutput {
  /** Overall status of the multi-launch processing operation */
  status: 'completed' | 'partial_success' | 'failed';

  /** Number of successfully processed launches */
  processedCount: number;

  /** Number of launches that failed during processing */
  failedCount: number;

  /** Array of errors encountered during processing */
  errors: Array<{ launchId: string; error: string }>;
}

/**
 * Interface for the component that generates summaries for multiple launches
 */
export interface IMultiLaunchSummaryGenerator {
  /**
   * Generates a summary text from multiple launch results
   * @param launchSummaries Array of individual launch results to summarize
   * @returns Promise resolving to the structured LLM output
   */
  generate(
    launchSummaries: IndividualLaunchResult[],
  ): Promise<ManagerLlmOutput>;
}
