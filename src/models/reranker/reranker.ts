import {
  AutoTokenizer,
  AutoModelForSequenceClassification as Model,
  PreTrainedModel,
  PreTrainedTokenizer,
} from '@huggingface/transformers';
import { ChunkVector } from '../../types/global.js';
import { ModelConfig } from '../config.js';
import type { AppLogger } from '../../logger.js';

export interface ScoredChunk {
  chunk: string;
  score: number;
  distance: number;
}

export class Reranker {
  private static model: PreTrainedModel | null = null;
  private static tokenizer: PreTrainedTokenizer | null = null;
  private static modelConfig: { name: string };

  constructor(private readonly logger: AppLogger) {}

  static async init(modelConfig: ModelConfig, logger: AppLogger) {
    if (!Reranker.model || Reranker.modelConfig?.name !== modelConfig.name) {
      try {
        Reranker.model = await Model.from_pretrained(modelConfig.name, {
          dtype: modelConfig.quantization,
        });
        logger.info(`Reranker model ${modelConfig.name} loaded.`);
      } catch (error) {
        logger.error('Error loading reranker model', { error });
        throw error;
      }
    }
    if (!Reranker.tokenizer) {
      try {
        Reranker.tokenizer = await AutoTokenizer.from_pretrained(
          modelConfig.name,
        );
        logger.info('Reranker tokenizer is loaded.');
      } catch (error) {
        logger.error('Error loading reranker tokenizer', { error });
        throw error;
      }
    }
  }

  async rerank(query: string, chunks: ChunkVector[]): Promise<ScoredChunk[]> {
    if (!Reranker.model) {
      throw new Error(
        'Reranker model os not initialized. Call Reranker.init() first.',
      );
    }
    if (!Reranker.tokenizer) {
      throw new Error(
        'Reranker tokenizer is not initialized. Call Reranker.init() first.',
      );
    }

    const queries = new Array(chunks.length).fill(query);
    const data = Reranker.tokenizer(queries, {
      text_pair: chunks.map(r => r.chunk),
      padding: true,
      truncation: true,
    });

    try {
      const rawData = await Reranker.model(data);
      const scoreData = rawData.logits.data as any[];
      let filtered: number[] = [];
      Object.entries(scoreData).map(([k, v]) => {
        if (typeof Number(k) === 'number') {
          filtered.push(v);
        }
      });
      const mapped: ScoredChunk[] = filtered.map((score, index) => ({
        score: +score.toFixed(2),
        chunk: chunks[index].chunk,
        distance: chunks[index].distance,
      }));

      return mapped.sort((a, b) => b.score - a.score);
    } catch (error) {
      this.logger.error('Error during reranking', { error });
      throw error;
    }
  }
}
