import { FeatureExtractionPipeline, pipeline } from '@huggingface/transformers';
import { MODELS, ModelType } from '../config.js';
import { Reranker } from '../reranker/reranker.js';
import { EmbeddingModel } from './base-model.js';
import { MiniLMEmbeddingModel } from './minilm.js';
import { AppLogger } from '../../logger.js';
import { Config } from '../../config/config.js';

interface ModelInstance {
  model: EmbeddingModel;
  reranker: Reranker;
}

export class EmbeddingModelFactory {
  private static instance: EmbeddingModel;
  public static model: FeatureExtractionPipeline;
  private static reranker: Reranker;
  private static logger: AppLogger;
  private static config: Config;

  static async init(logger: AppLogger, config: Config): Promise<void> {
    this.logger = logger;
    this.config = config;
    const modelName = this.config.getEmbeddingModelName();
    if (!EmbeddingModelFactory.instance) {
      try {
        const { name } = MODELS[modelName];
        EmbeddingModelFactory.model = await pipeline(
          'feature-extraction',
          name,
        );
        this.logger.info(`Embedding model ${name} loaded.`);

        // Both MINILM and MINILML12 use the same embedding model implementation
        EmbeddingModelFactory.instance = new MiniLMEmbeddingModel(
          EmbeddingModelFactory.model,
          this.config,
        );
        EmbeddingModelFactory.reranker = new Reranker(this.logger);
      } catch (error) {
        this.logger.error({ error }, 'Error loading embedding model');
        throw error;
      }
    }
  }

  static getInstance(): ModelInstance {
    if (!EmbeddingModelFactory.instance) {
      throw new Error(
        `EmbeddingModel not initialized. Call EmbeddingModelFactory.init() first!`,
      );
    }
    return {
      model: EmbeddingModelFactory.instance,
      reranker: EmbeddingModelFactory.reranker,
    };
  }
}
