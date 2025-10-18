import { AgentState } from '../query/types.js';

export interface Constructor<T> {
  new (...args: any[]): T;
}

export interface CodeEmbedding {
  vector: number[];
  chunk: string;
}

export type TableType =
  | 'services'
  | 'api_tests'
  | 'ui_steps'
  | 'ui_pages'
  | 'ui_tests';

export interface ChunkVector {
  id: number;
  chunk: string;
  vector: number[];
  distance: number;
}

export interface ScoredChunk {
  chunk: string;
  score: number;
  distance: number;
  combinedScore?: number;
}

export interface QueryResult {
  results: Array<Array<Record<string, unknown>>>;
  duration: number;
}

export interface TestContext {
  file: string;
  line: number;
  code: string;
  errorExpression: string;
  suiteName: string;
  testName: string;
}

export interface TableResults {
  table: TableType;
  chunks: ResultChunk[];
}

export interface PromptStrategy {
  generateSystemPrompt(): string;
}

export interface ErrorAnalysisPrompt extends PromptStrategy {
  generateUserPrompt(
    errorStack: string | undefined,
    testContext: TestContext,
    relevantContexts: TableResults[],
  ): string;
}

export interface LaunchSummaryPrompt extends PromptStrategy {
  generateUserPrompt(contexts: AgentState[]): string;
}

export interface ParsedChunk {
  file: string;
  content: string;
}

export interface ResultChunk extends ParsedChunk {
  score: number;
}
