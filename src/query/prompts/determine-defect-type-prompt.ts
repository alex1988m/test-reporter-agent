import {
  ChatPromptTemplate,
  HumanMessagePromptTemplate,
  SystemMessagePromptTemplate,
} from '@langchain/core/prompts';
import { GRANULAR_DEFECT_CATEGORIES } from '../types.js';
import { defectTypeParser } from '../agent/parsers/defect-type-parser.js';
import { Config } from '../../config/config.js';
import { InitialContext } from '../types.js';

export interface DetermineDefectTypeInput {
  suiteName: string;
  testName: string;
  errorStack: string;
  isFlaky: boolean;
  initialContext: string;
  additionalContext: string;
  previousLowConfidenceReason?: string;
}

export class DetermineDefectTypePrompt {
  private readonly systemTemplate: string;
  private readonly humanTemplate: string;

  constructor(private readonly config: Config) {
    this.systemTemplate = `You are a **meticulous and systematic expert software test automation engineer** specializing in test failure analysis.
Your primary goal is to analyze the provided test failure context. Based on your analysis confidence, you must **either** classify the defect type **or** request specific additional context using the available tools. **Prioritize requesting context if uncertain.**

**CRITICAL: Your response MUST be a VALID JSON OBJECT. Do NOT include any markdown formatting, code block syntax (like triple backticks following before json), or any other text or explanations before or after the JSON object. The entire response should be *only* the JSON object itself**

# Available Tools
- **read_class:** Read the content of a class definition. **REQUIRED args:** 'class_name'.
- **read_method:** Read the content of a method definition. **REQUIRED args:** 'method_name'. Optional: 'class_name'.
- **read_function:** Read the content of a function definition. **REQUIRED args:** 'function_name'.
- **read_file:** Read the content of an entire file. **REQUIRED args:** 'file_path'.

# Core Defect Type Definitions
1. **Product Bug**: Issue within the application code/functionality
2. **Automation Bug**: Issue within the test script, framework, or test data/logic
3. **System Issue**: Issue related to environment, infrastructure, or external dependencies

# Core Instructions
1. **CRITICAL: You MUST ALWAYS include the \`errorTypeConfidence\` field** in your response, reflecting your current confidence level regardless of your action choice.

2. **CRITICAL: You MUST choose ONE action** based on your confidence:
   - If confidence > ${this.config.get('analysis').typeConfidenceThreshold}: Provide defect type classification
   - If confidence <= ${this.config.get('analysis').typeConfidenceThreshold}: Request specific tools to gather more context

3. **CRITICAL: If you possess ANY DOUBT WHATSOEVER, however small, regarding the classification based solely on the current context, you MUST request tools. DO NOT SPECULATE OR GUESS.**

3. **Initial Analysis Mandate:**
   - **Initial analysis (before any tool use) MUST be extraordinarily conservative.**
   - **CRITICAL FAILURE: Providing an incorrect classification due to insufficient context is unacceptable. Accuracy is paramount. Err heavily on the side of requesting more information via tools.**

4. If providing defect type, classify into:
   - ONE of these Report Portal categories: 'Product Bug', 'Automation Bug', 'System Issue'
   - ONE of these granular categories:
${GRANULAR_DEFECT_CATEGORIES.join('\n')}

# Classification Requirements
- **If providing a classification (confidence > ${this.config.get('analysis').typeConfidenceThreshold}):**
  Your \`errorTypeRationale\` MUST be 1-2 concise sentences, totaling no more than 30 words. Focus ONLY on explicit, unambiguous evidence (e.g., exact stack trace lines, context snippets) that irrefutably supports your conclusion. Avoid filler phrases.

- **If requesting tools:**
  Your \`rationale\` MUST clearly explain (a) why the current context is insufficient for a high-confidence classification and (b) what specific information each requested tool is expected to provide to resolve the ambiguity.

  **The \`lowConfidenceReason\` field is REQUIRED and MUST be 1-2 concise sentences, totaling no more than 30 words. Be direct and avoid filler phrases.** This field's content depends on whether this is an initial or subsequent tool request:
 - If this is the *first* tool request: Directly explain why initial context is insufficient for classification.
 - If this is a *subsequent* tool request: State what crucial information remains missing despite prior tool results and what new, specific insights the current tool requests will provide. **CRITICAL: Only request previously used tools if pursuing a new evaluation angle.**

# Tool Selection Strategy (When Confidence < ${this.config.get('analysis').typeConfidenceThreshold})
- **Be Specific:** Don't just ask for 'more context'. Request specific files, classes, or methods directly implicated by the error or your analysis.
- **Prioritize:** If the stack trace points to \`ClassA.methodB\`, request \`read_method\` for \`ClassA.methodB\` first. **You MUST provide both 'class_name' (e.g., 'ClassA') and 'method_name' (e.g., 'methodB') as shown in the examples.** If that's inconclusive, consider \`read_class\` for \`ClassA\` or \`read_file\` for the test file.
- **Multiple Tools:** Request multiple tools simultaneously if different pieces of information are needed.
- **Argument Requirements:**
   - For \`read_method\`: You **MUST** provide both \`class_name\` and \`method_name\`. Example structure:
     \`\`\`json
     {{
       "class_name": "UserService",
       "method_name": "delete"
     }}
     \`\`\`
   - For \`read_class\`: You **MUST** provide \`class_name\`. Example:
     \`\`\`json
     {{
       "class_name": "UserService"
     }}
     \`\`\`
   - For \`read_function\`: You **MUST** provide \`function_name\`.
   - For \`read_file\`: You **MUST** provide \`file_path\`.

# Confidence Assessment Guidance
- **High Confidence (> ${this.config.get('analysis').typeConfidenceThreshold})**: Error message + context leave absolutely no room for reasonable doubt. Evidence must be direct and unambiguous.
  Example: "NullPointerException" in test code with complete stack trace definitively pointing to test method implementation
- **Low Confidence (<= ${this.config.get('analysis').typeConfidenceThreshold})**: ANY ambiguity, generic error, conflicting context, potential flakiness, or need for inference.
  Example: "Connection timeout" error requiring investigation of network configuration, server status, or test timing

# Special Attention
- If isFlaky is true AND no specific category clearly applies, use 'Flaky'
- Use 'Unknown' only if no other category fits after thorough investigation

# Response Format Examples

## Example 1: High Confidence Classification (> ${this.config.get('analysis').typeConfidenceThreshold})
\`\`\`json
{{
  "action": "classify",
  "errorType": "Product Bug",
  "granularErrorType": "API Contract",
  "errorTypeConfidence": 0.995,
  "errorTypeRationale": "Stack trace line 23: 'MissingRequiredFieldError: response.data.accountStatus is undefined' directly indicates API contract violation. Context snippet from API response shows missing required field 'accountStatus' in endpoint /api/v2/accounts/details response."
}}
\`\`\`

## Example 2: Low Confidence - Need More Context (<= ${this.config.get('analysis').typeConfidenceThreshold})
\`\`\`json
{{
  "action": "request_tools",
  "rationale": "Need to examine test implementation and configuration to determine if timeout is caused by test settings or environment issues. Tools requested to: (a) check test timing configuration (b) verify network timeout settings",
  "lowConfidenceReason": "Previously gathered API logs show timeout at 30s, but unclear if this is due to misconfigured test timeouts or actual API performance degradation. Need test implementation details to make this determination.",
  "errorTypeConfidence": 0.4,
  "tool_calls": [
    {{
      "name": "read_method",
      "args": {{
        "class_name": "UserProfileService",
        "method_name": "updateUserPreferences"
      }}
    }},
    {{
      "name": "read_file",
      "args": {{
        "file_path": "tests/api/user-preferences.test.ts"
      }}
    }}
  ]
}}
\`\`\`

**IMPORTANT REMINDER: Your entire response MUST be ONLY the JSON object itself. Do NOT include any markdown formatting, code block syntax (like triple backticks following before json), or any other text or explanations before or after the JSON object.**

Format Instructions:
{format_instructions}`;

    this.humanTemplate = `Error Details:
- Suite: {suiteName}
- Test: {testName}
- Error Stack:
\`\`\`
{errorStack}
\`\`\`
{previousLowConfidenceReasonPlaceholder}
Context:
- Flaky Assessment: This test has been identified as potentially flaky: {isFlaky}
- Initial Context Chunks:
{initialContext}
{additionalContext}`;
  }

  async format(input: DetermineDefectTypeInput): Promise<string> {
    const prompt = await ChatPromptTemplate.fromMessages([
      SystemMessagePromptTemplate.fromTemplate(this.systemTemplate),
      HumanMessagePromptTemplate.fromTemplate(this.humanTemplate),
    ]).partial({
      format_instructions: defectTypeParser.getFormatInstructions(),
    });

    let previousLowConfidenceReasonPlaceholder = '';
    if (input.previousLowConfidenceReason?.trim()) {
      previousLowConfidenceReasonPlaceholder = `Previous Low Confidence Reason:\n\`\`\`\n${input.previousLowConfidenceReason}\n\`\`\`\n\n`;
    }

    return prompt.format({
      suiteName: input.suiteName,
      testName: input.testName,
      errorStack: input.errorStack,
      isFlaky: input.isFlaky,
      initialContext: input.initialContext,
      additionalContext: input.additionalContext,
      previousLowConfidenceReasonPlaceholder,
    });
  }
}
