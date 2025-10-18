import { z } from 'zod';
import { StructuredOutputParser } from '@langchain/core/output_parsers';
import { GRANULAR_DEFECT_CATEGORIES } from '../../types.js';
import { ToolCallSchema } from './tool-call-schema.js';

/**
 * Base schema containing fields required for all defect type outputs
 */
const BaseDefectTypeSchema = z.object({
  errorTypeConfidence: z.number().min(0.0).max(1.0).optional(),
});

/**
 * Schema for tool request action output.
 * Used when the LLM needs to request additional context.
 */
const ToolRequestSchema = BaseDefectTypeSchema.extend({
  action: z.literal('request_tools'),
  tool_calls: z.array(ToolCallSchema).min(0),
  rationale: z.string().describe('Explanation of why these tools are needed'),
  lowConfidenceReason: z
    .string()
    .min(1)
    .describe(
      'Required explanation of why confidence is low and what specific information is missing.',
    ),
});

/**
 * Schema for classification action output.
 * Used when the LLM can determine the defect type.
 */
const ClassificationSchema = BaseDefectTypeSchema.extend({
  action: z.literal('classify'),
  errorType: z.enum(['Product Bug', 'Automation Bug', 'System Issue']),
  granularErrorType: z.enum(GRANULAR_DEFECT_CATEGORIES),
  errorTypeRationale: z
    .string()
    .describe('The rationale behind the defect type classification.'),
});

/**
 * Combined schema for structured LLM output when determining defect type.
 * Uses discriminated union based on the 'action' field.
 */
export const DefectTypeOutputSchema = z.discriminatedUnion('action', [
  ClassificationSchema,
  ToolRequestSchema,
]);

export type DefectTypeOutput = z.infer<typeof DefectTypeOutputSchema>;

/**
 * Parser instance for processing LLM responses into structured DefectTypeOutput objects.
 * Includes format instructions in its formatting template for the LLM.
 */
export const defectTypeParser = StructuredOutputParser.fromZodSchema(
  DefectTypeOutputSchema,
);
