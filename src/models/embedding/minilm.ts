import { FeatureExtractionPipeline } from '@huggingface/transformers';
import { EmbeddingModel } from './base-model.js';
import { Config } from '../../config/config.js';

export class MiniLMEmbeddingModel extends EmbeddingModel {
  constructor(model: FeatureExtractionPipeline, config: Config) {
    super(model, config);
  }
  async generateEmbedding(chunk: string): Promise<number[]> {
    const output = await this.model(chunk, {
      pooling: 'mean',
      normalize: true,
    });
    return Array.from(output.data);
  }
}
