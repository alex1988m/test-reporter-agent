import { FeatureExtractionPipeline } from '@huggingface/transformers';
import { MODELS, ModelType } from '../config.js';
import { Config } from '../../config/config.js';

export abstract class EmbeddingModel {
  protected model: FeatureExtractionPipeline;
  private readonly config: Config;

  constructor(model: FeatureExtractionPipeline, config: Config) {
    this.model = model;
    this.config = config;
  }

  abstract generateEmbedding(chunk: string): Promise<number[]>;

  getDimension(): number {
    const modelName = this.config.getEmbeddingModelName();
    return MODELS[modelName as ModelType].dimension;
  }
}
