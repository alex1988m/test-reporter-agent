import { MODELS, ModelType } from '../models/config.js';
import { EmbeddingModelFactory } from '../models/embedding/factory.js';
import { Tokenizer } from '../models/tokenizer/tokenizer.js';
import { TOKENS } from '../di/container.js';
import { Container } from '../di/container.js';
import { AppLogger } from '../logger.js';
import { Config } from '../config/config.js';
import { ServiceMetadataExtractor } from './extractors/service.js';
import { ApiTestMetadataExtractor } from './extractors/api-test.js';
import { UiStepMetadataExtractor } from './extractors/ui-step.js';
import { UiPageMetadataExtractor } from './extractors/ui-page.js';
import { UiFeatureMetadataExtractor } from './extractors/ui-feature.js';
import { IChunkExtractor } from './file-processor.js';
import { IFileSystem } from './types.js';

export interface ChunkExtractors {
  serviceExtractor: IChunkExtractor;
  apiTestExtractor: IChunkExtractor;
  uiStepExtractor: IChunkExtractor;
  uiPageExtractor: IChunkExtractor;
  uiFeatureExtractor: IChunkExtractor;
}

export class ChunkExtractorFactory {
  private static tokenizer: Tokenizer | undefined;
  private static serviceExtractor: IChunkExtractor;
  private static apiTestExtractor: IChunkExtractor;
  private static uiStepExtractor: IChunkExtractor;
  private static uiPageExtractor: IChunkExtractor;
  private static uiFeatureExtractor: IChunkExtractor;
  private static config: Config;

  private constructor() {}

  private static initializeTokenizer(): Tokenizer {
    const modelName = this.config.getEmbeddingModelName();
    const { maxTokens } = MODELS[modelName as ModelType];
    const container = Container.getInstance();
    const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
    return new Tokenizer(
      maxTokens,
      EmbeddingModelFactory.model.tokenizer,
      logger,
    );
  }

  private static initializeExtractors(
    tokenizer: Tokenizer,
    fs: IFileSystem,
    logger: AppLogger,
  ): ChunkExtractors {
    const modelName = this.config.getEmbeddingModelName();

    switch (modelName) {
      case 'MINILM':
      case 'MINILML12':
        return {
          serviceExtractor: new ServiceMetadataExtractor(tokenizer, fs, logger),
          apiTestExtractor: new ApiTestMetadataExtractor(tokenizer, fs, logger),
          uiStepExtractor: new UiStepMetadataExtractor(tokenizer, fs, logger),
          uiPageExtractor: new UiPageMetadataExtractor(tokenizer, fs, logger),
          uiFeatureExtractor: new UiFeatureMetadataExtractor(
            tokenizer,
            fs,
            logger,
          ),
        };
      default:
        throw new Error('Only MINILM and MINILML12 are supported for now!');
    }
  }

  static createExtractors(fs: IFileSystem, config: Config): ChunkExtractors {
    this.config = config;
    if (
      !this.serviceExtractor ||
      !this.apiTestExtractor ||
      !this.uiStepExtractor ||
      !this.uiPageExtractor ||
      !this.uiFeatureExtractor
    ) {
      this.tokenizer = this.initializeTokenizer();
      const container = Container.getInstance();
      const logger = container.resolve<AppLogger>(TOKENS.AppLogger);
      const extractors = this.initializeExtractors(this.tokenizer!, fs, logger);
      this.serviceExtractor = extractors.serviceExtractor;
      this.apiTestExtractor = extractors.apiTestExtractor;
      this.uiStepExtractor = extractors.uiStepExtractor;
      this.uiPageExtractor = extractors.uiPageExtractor;
      this.uiFeatureExtractor = extractors.uiFeatureExtractor;
    }

    return {
      serviceExtractor: this.serviceExtractor,
      apiTestExtractor: this.apiTestExtractor,
      uiStepExtractor: this.uiStepExtractor,
      uiPageExtractor: this.uiPageExtractor,
      uiFeatureExtractor: this.uiFeatureExtractor,
    };
  }
}
