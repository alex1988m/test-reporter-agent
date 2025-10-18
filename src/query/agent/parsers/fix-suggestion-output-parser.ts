import { z } from 'zod';
import { StructuredOutputParser } from '@langchain/core/output_parsers';
import { ToolCallSchema } from './tool-call-schema.js';

// Schema for the fix suggestion details
const FixSuggestionDetailsSchema = z.object({
  target: z
    .enum(['Test Code', 'Service Code', 'External Issue'])
    .describe('The target of the suggested fix (code to modify)'),
  nature: z
    .enum(['Fix', 'Improvement'])
    .describe('The nature of the suggested change (fix or improvement)'),
  fix_description: z
    .string()
    .describe('Detailed explanation and description of the fix.'),
  code_changes: z
    .array(
      z.object({
        file: z.string(),
        changes: z.array(
          z.object({
            original: z.string(),
            updated: z.string(),
          }),
        ),
      }),
    )
    .optional()
    .describe('Specific code changes suggested'),
  fixRationale: z
    .string()
    .optional()
    .describe('The reasoning behind the suggested fix.'),
});

// Schema for high-confidence fix suggestions
const FixDetailsSchema = z.object({
  action: z
    .literal('provide_fix')
    .describe('Indicates a high-confidence fix is provided.'),
  fixConfidence: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe('Confidence score (0-1) in the analysis'),
  // Always-present analysis fields
  testPurpose: z
    .string()
    .optional()
    .describe('The purpose of the test that failed, present regardless of fix confidence'),
  root_cause: z
    .string()
    .describe('The root cause of the failure, always present in analysis'),
  prevention_strategy: z
    .array(z.string())
    .optional()
    .describe('Strategies to prevent similar failures, included in all analyses'),
  // Fix-specific fields
  fix_suggestion: FixSuggestionDetailsSchema,
});

// Schema for low-confidence tool requests
const ToolRequestSchema = z.object({
  action: z
    .literal('request_tools')
    .describe('Indicates low confidence, requesting specific tools.'),
  fixConfidence: z
    .number()
    .min(0)
    .max(1)
    .describe('Confidence score (0-1) in the analysis'),
  // Always-present analysis fields
  testPurpose: z
    .string()
    .optional()
    .describe('The purpose of the test that failed, present regardless of fix confidence'),
  root_cause: z
    .string()
    .describe('The root cause of the failure, always present in analysis'),
  prevention_strategy: z
    .array(z.string())
    .optional()
    .describe('Strategies to prevent similar failures, included in all analyses'),
  // Tool request specific fields
  tool_calls: z
    .array(ToolCallSchema)
    .min(0)
    .describe('An array of one or more tool calls needed.'),
  reasoning: z
    .string()
    .optional()
    .describe('Optional reasoning for why these tools are needed.'),
  lowConfidenceReason: z
    .string()
    .min(1)
    .describe(
      'Required explanation of why confidence is low and what specific information is missing.',
    ),
});

// Main union schema for the LLM output
export const FixSuggestionOutputSchema = z
  .discriminatedUnion('action', [FixDetailsSchema, ToolRequestSchema])
  .describe(
    'The structured output from the LLM, either a fix suggestion or a request for tools.',
  );

// Export the parser instance
export const fixSuggestionParser = StructuredOutputParser.fromZodSchema(
  FixSuggestionOutputSchema,
);

// Export the type for convenience
export type FixSuggestionOutput = z.infer<typeof FixSuggestionOutputSchema>;
