import { z } from 'zod';
import { StructuredOutputParser } from 'langchain/output_parsers';

export const DetailedLaunchSummaryDataSchema = z.object({
  launchInfo: z.object({
    launchName: z.string().describe('Launch name with number'),
    environment: z.string().describe('Test environment'),
    testType: z.string().describe('Type of tests'),
    tenant: z.string().describe('Tenant name'),
    initiator: z.string().describe('Launch initiator'),
    totalFailedTests: z.number().describe('Total number of failed tests'),
    totalClusters: z.number().describe('Total number of error clusters')
  }).describe('Basic launch information'),

  impact: z.object({
    overallSeverity: z.enum(['Critical', 'High', 'Medium', 'Low'])
      .describe('Overall severity assessment'),
    areas: z.array(z.string())
      .describe('List of affected services and fix targets'),
    confidenceAssessment: z.string()
      .describe('Assessment of areas with low confidence scores')
  }).describe('Impact assessment information'),

  keyFindings: z.array(z.string())
    .min(2)
    .max(4)
    .describe('2-4 bullet points highlighting most important findings'),

  failureDistribution: z.array(z.object({
    category: z.string().describe('Error category or type'),
    count: z.number().describe('Number of cases in this category'),
    confidenceLevel: z.number().optional()
      .describe('Optional confidence level percentage')
  })).describe('Categorized breakdown of failures'),

  recommendedFocus: z.array(z.string())
    .min(1)
    .max(3)
    .describe('1-3 highest priority areas for investigation')
}).describe('Detailed structured data for launch summary analysis');

// Renamed type for the detailed schema
export type DetailedLaunchSummaryData = z.infer<typeof DetailedLaunchSummaryDataSchema>;

// Parser for the detailed schema
export const detailedLaunchSummaryDataParser = StructuredOutputParser.fromZodSchema(DetailedLaunchSummaryDataSchema);

// New top-level schema that includes both concise and detailed summaries
export const LaunchSummaryOutputSchema = z.object({
  conciseSummary: z.string()
    .describe('A summary of the launch derived from detailedSummaryData (2-4 key bullet points including area impact and severity, max 100 words).'),
  detailedSummaryData: DetailedLaunchSummaryDataSchema
    .describe('Structured data for the detailed launch report')
}).describe('New top-level launch summary output schema including concise and detailed summaries');

// New type for the combined schema
export type LaunchSummaryOutput = z.infer<typeof LaunchSummaryOutputSchema>;

// Parser for the combined schema
export const launchSummaryParser = StructuredOutputParser.fromZodSchema(LaunchSummaryOutputSchema);