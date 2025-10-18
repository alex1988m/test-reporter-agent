// src/query/agent/nodes/get-initial-context-node.ts
import { AgentState, INode } from '../../types.js';
import { TestContextExtractor } from '../../../processors/extractors/test-context-extractor.js';
import { EmbeddingModel } from '../../../models/embedding/base-model.js';
import { IEmbeddingDatabase } from '../../../db/db.js';
import { Config } from '../../../config/config.js';
import { ERROR_TYPE_KNOWN, ERROR_HANDLER } from '../node-names.js';
import { Reranker } from '../../../models/reranker/reranker.js';
import { RankingStrategy } from '../../ranking/ranking-strategy.js';
import { FileSystem } from '../../../processors/fs.js';
import { AppLogger } from '../../../logger.js';
import {
  ChunkVector,
  ResultChunk,
  ScoredChunk,
  TestContext,
} from '../../../types/global.js';

export class GetInitialContextNode implements INode {
  constructor(
    // Inject dependencies
    private embeddingModel: EmbeddingModel,
    private db: IEmbeddingDatabase,
    private config: Config,
    private reranker: Reranker,
    private rankingStrategy: RankingStrategy,
    private fs: FileSystem,
    private testContextExtractor: TestContextExtractor, // Inject extractor
    private readonly logger: AppLogger,
  ) {}

  async execute(state: AgentState): Promise<Partial<AgentState>> {
    try {
      // --- Input Validation ---
      if (!state.errorStack || !state.suiteName || !state.testName) {
        const msg = `Missing required state fields: errorStack(${!!state.errorStack}), suiteName(${!!state.suiteName}), testName(${!!state.testName})`;
        this.logger.error(
          { component: 'GetInitialContextNode', clusterId: state.clusterId },
          msg,
        );
        throw new Error(msg);
      }

      const query = `${state.suiteName} ${state.testName}`;

      // --- Orchestrate context gathering ---
      const testContext = await this._extractTestContext(
        state.errorStack,
        state.suiteName,
        state.testName,
      );

      const rankedResults = await this._queryAndRank(query);

      const processedChunks = this._processResults(rankedResults);
      const enrichedChunks = await this._enrichContext(processedChunks);

      const result = {
        initialContext: {
          testContext,
          servicesContext: enrichedChunks,
        },
        next: ERROR_TYPE_KNOWN,
      };

      return result;
    } catch (error: any) {
      this.logger.error(
        {
          component: 'GetInitialContextNode',
          clusterId: state.clusterId,
          err: error,
        },
        'Failed to get initial context',
      );
      return {
        error: `GetInitialContextNode failed: ${error.message}`,
        next: ERROR_HANDLER,
      };
    }
  }

  /**
   * Extracts test context information from the stack trace.
   */
  private async _extractTestContext(
    errorStack: string,
    suiteName: string,
    testName: string,
  ): Promise<TestContext | undefined> {
    const testContextPartial =
      await this.testContextExtractor.extractFromStackTrace(errorStack);

    if (
      testContextPartial?.file &&
      testContextPartial?.line &&
      testContextPartial?.code &&
      testContextPartial?.errorExpression
    ) {
      return {
        file: testContextPartial.file,
        line: testContextPartial.line,
        code: testContextPartial.code,
        errorExpression: testContextPartial.errorExpression,
        suiteName: suiteName,
        testName: testName,
      };
    } else {
      this.logger.warn(
        'Could not extract complete test context from stack trace.',
      );
      return undefined;
    }
  }

  /**
   * Generates embeddings, queries the database, reranks, and ranks the results.
   */
  private async _queryAndRank(query: string): Promise<ScoredChunk[][]> {
    const queryEmbedding = await this.embeddingModel.generateEmbedding(query);
    const topK = this.config.get('embedding').numResults;
    const rawResults: ChunkVector[][] = await this.db.query(
      queryEmbedding,
      topK,
    );

    const rerankedResults: ScoredChunk[][] = await Promise.all(
      rawResults.map(chunks => this.reranker.rerank(query, chunks)),
    );

    const rankedResults: ScoredChunk[][] = rerankedResults.map(
      (chunks, index) => this.rankingStrategy.rank(chunks, index),
    );

    return rankedResults;
  }

  /**
   * Processes ranked results into a flat array of ResultChunk, sorted by score.
   */
  private _processResults(rankedResults: ScoredChunk[][]): ResultChunk[] {
    let finalChunks: ResultChunk[] = [];
    rankedResults.forEach((chunks, index) => {
      // const table = TABLES[index] as TableType; // Table info not currently used downstream
      const processed = this._parseChunks(chunks);
      finalChunks.push(...processed);
    });

    // Sort by score descending
    finalChunks.sort((a, b) => b.score - a.score);
    return finalChunks;
  }

  /**
   * Enriches context chunks by reading full file content for configured paths.
   */
  private async _enrichContext(chunks: ResultChunk[]): Promise<ResultChunk[]> {
    await Promise.all(
      chunks.map(async chunk => {
        if (chunk.file && this._isServicePath(chunk.file)) {
          try {
            const lineLimit = this.config.get('analysis').enrichmentLineLimit;
            chunk.content = await this.fs.readFirstNLines(chunk.file, lineLimit);
          } catch (error) {
            this.logger.warn(
              { err: error },
              `Failed to read/enrich service file: ${chunk.file}`,
            );
            // Keep original chunk content on error
          }
        }
      }),
    );
    return chunks;
  }

  /**
   * Checks if a file path matches any of the configured enrichment paths.
   */
  private _isServicePath(filePath: string): boolean {
    const enrichmentPaths = this.config.get('analysis').contextEnrichmentPaths;
    return enrichmentPaths.some(servicePath => filePath.includes(servicePath));
  }

  // Helper function adapted from ResultProcessingStage
  /**
   * Parses individual ScoredChunks (assumed to be JSON strings) into ResultChunk objects.
   * Handles potential parsing errors.
   */
  private _parseChunks(chunks: ScoredChunk[]): ResultChunk[] {
    return chunks.map(result => {
      try {
        // Assuming chunk is JSON string { file: string, content: string }
        const parsed = JSON.parse(result.chunk);
        return {
          file: parsed.file,
          content: parsed.content,
          score: result.combinedScore ?? result.score ?? 0, // Use combinedScore if available
        };
      } catch (error) {
        // Handle cases where chunk might not be JSON
        this.logger.warn({ err: error }, 'Failed to parse chunk as JSON');
        return {
          file: 'unknown', // Or try to infer from context if possible
          content: result.chunk, // Keep raw content
          score: result.combinedScore ?? result.score ?? 0,
        };
      }
    });
  }
}
