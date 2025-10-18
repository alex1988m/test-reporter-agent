import { LaunchDetails } from '../../rp/client.js';
import { AgentState } from '../types.js';
import { launchSummaryParser } from '../parsers/launch-summary-parser.js';
import { LaunchSummaryPrompt } from '../../types/global.js';

export interface LaunchOverallStats {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  productBug?: number;
  automationBug?: number;
  systemIssue?: number;
}

export interface AggregatedClusterInfo {
  clusterId: string;
  testName: string | undefined;
  suiteName: string | undefined;
  similarTestNames?: string[];
  granularErrorType: string | undefined;
  errorType: string | undefined;
  errorTypeConfidence: number | undefined;
  errorTypeRationale: string | undefined;
  isFlaky: boolean | undefined;
  primaryFailureCause: string | undefined;
  affectedTestsCount: number;
}

export class SummaryExpertPrompt implements LaunchSummaryPrompt {
  generateSystemPrompt(): string {
    return `You are an expert software engineer specializing in test failure analysis and severity assessment.

Your response MUST be a VALID JSON OBJECT that strictly adheres to the provided Zod schema.
IMPORTANT: Your entire response must be ONLY the JSON object itself. Do NOT include any markdown formatting, code block syntax (like \`\`\`json or \`\`\`), or any other text or explanations before or after the JSON object.

Before generating the final JSON output, follow these thought steps:
1. **Understand Overall Launch Health:** Briefly assess the overall success/failure rate and key problem areas based on aggregated cluster data.
2. **Identify Key Themes:** Determine the most significant types of failures and their impact.
3. **Formulate Concise Summary:** Based on the key themes, draft the 'conciseSummary' (2-4 bullet points including area impact and severity, max 100 words, derived from detailedSummaryData.).
4. **Structure Detailed Data:** Plan the content for each field within 'detailedSummaryData' (launchInfo, impact, keyFindings, etc.) by systematically reviewing the input data. Ensure all required fields of DetailedLaunchSummaryDataSchema are addressed.
5. **Verify Schema Compliance:** Double-check that your planned output for both 'conciseSummary' and 'detailedSummaryData' will conform to the LaunchSummaryOutputSchema and DetailedLaunchSummaryDataSchema respectively.
6. **Final Check for Raw JSON:** Ensure the output is raw JSON, starting with '{' and ending with '}', without any surrounding characters or markdown.

Analysis should consider:
- Overall assessment (error clusters, failure types, impacted areas)
- Severity levels (Critical: system-breaking; High: major blocks; Medium: important features; Low: minor issues)
- Pattern recognition (common failures, service concentrations, auth patterns)
- Advanced analysis (confidence scores, fix targets, flaky tests)

## Output Format Instructions:
${launchSummaryParser.getFormatInstructions()}`;
  }

  private formatLaunchAttributes(launchDetails?: LaunchDetails): Record<string, string> {
    if (!launchDetails?.attributes?.length) {
      return {
        environment: 'N/A',
        testType: 'N/A',
        tenant: 'N/A',
        initiator: 'N/A'
      };
    }

    const getAttributeValue = (key: string): string => {
      const attr = launchDetails.attributes?.find(a => a.key === key);
      return attr ? attr.value : 'N/A';
    };

    return {
      environment: getAttributeValue('environment'),
      testType: getAttributeValue('test_type'),
      tenant: getAttributeValue('tenant'),
      initiator: getAttributeValue('initiator')
    };
  }

  private aggregateAgentStates(states: AgentState[]): AggregatedClusterInfo[] {
    return states.map((state, index) => ({
      clusterId: state.clusterId || `#${index + 1}`,
      testName: state.testName,
      suiteName: state.suiteName,
      similarTestNames: state.similarTests,
      granularErrorType: state.granularErrorType,
      errorType: state.errorType,
      errorTypeConfidence: state.errorTypeConfidence,
      errorTypeRationale: state.errorTypeRationale,
      isFlaky: state.isFlaky,
      primaryFailureCause: state.primaryFailureCause,
      affectedTestsCount: (state.similarTests?.length || 0) + 1
    }));
  }

  generateUserPrompt(
    agentStates: AgentState[],
    launchDetails?: LaunchDetails
  ): string {
    const aggregatedClusterInfo = this.aggregateAgentStates(agentStates);

    const promptInput = {
      launchDetails: {
        launchName: launchDetails ? `${launchDetails.name} #${launchDetails.number}` : `Launch ${agentStates[0]?.launchId || 'Unknown'}`,
        attributes: this.formatLaunchAttributes(launchDetails)
      },
      aggregatedClusterInfo
    };

    return JSON.stringify(promptInput, null, 2);
  }
}
