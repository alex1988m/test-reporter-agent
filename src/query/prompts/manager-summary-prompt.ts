// src/query/prompts/manager-summary-prompt.ts
import { IndividualLaunchResult } from '../types.js';
import { managerLlmParser } from '../parsers/manager-summary-parser.js'; // Для получения инструкций формата

export class ManagerSummaryPrompt {
  generateSystemPrompt(): string {
    const formatInstructions = managerLlmParser.getFormatInstructions();

    return `You are an expert AI assistant tasked with analyzing a list of software launch summaries. Your goal is to provide a high-level manager's report.
You MUST respond with a JSON object that strictly adheres to the following format instructions.
Ensure all text is in English.
Focus on aggregating insights and providing a consolidated view.
The 'overallSummary' should be a brief, executive-level summary.
'keyAchievements' should highlight significant positive outcomes.
'criticalIssues' should point out major problems or blockers.
'recurringThemes' should identify patterns observed across multiple launches.
'recommendedFocusAreas' should suggest areas for attention or improvement.
If some fields like 'keyAchievements' or 'criticalIssues' are not applicable based on the input, provide empty arrays for them, or omit the fields if the schema allows. 'overallSummary' is mandatory.
Provide thoughtful and concise descriptions. For 'estimatedImpact', use terms like 'High', 'Medium', 'Low', or a brief justification if applicable.
Do not include any explanations or text outside the JSON object.

${formatInstructions}
`;
  }

  generateUserPrompt(launchSummaries: IndividualLaunchResult[]): string {
    const summariesList = launchSummaries
      .map(
        (s, index) =>
          `Launch ${index + 1} (ID: ${s.launchId}, Team: ${s.teamName}, Status: ${s.status === 'success' ? 'Success' : 'Error'}):\nConcise Summary: ${s.conciseSummary}\n${s.error ? `Processing Error: ${s.error}\n` : ''}`,
      )
      .join('\n---\n');

    return `Here are the concise summaries for ${launchSummaries.length} launches:

${summariesList}

Please generate the manager's report based on these summaries, adhering strictly to the JSON format instructions provided in the system prompt. Analyze the provided summaries to identify key achievements, critical issues, recurring themes, and recommend focus areas. Synthesize an overall summary.`;
  }
}