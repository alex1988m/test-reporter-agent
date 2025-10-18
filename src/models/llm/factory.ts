import { AppLogger } from '../../logger.js';
import { type ILlmClient } from './types.js';
import { OllamaClient } from './ollama/client.js';
import { OpenAIClient } from './openai/client.js';
import { ollamaConfigSchema } from './ollama/config.js';
import { openaiConfigSchema } from './openai/config.js';
import { ModelError } from '../../errors.js';
import { Config } from '../../config/config.js';

export class LlmClientFactory {
  private static instance: ILlmClient | null = null;
  private static logger: AppLogger;
  private static config: Config;

  static async init(logger: AppLogger, config: Config): Promise<void> {
    this.logger = logger;
    this.config = config;
    if (this.instance) {
      return;
    }

    const provider = this.config.getLLMProvider();

    switch (provider) {
      case 'ollama':
        this.instance = await this.createOllamaClient();
        break;
      case 'openai':
        this.instance = await this.createOpenAIClient();
        break;
      default:
        throw new ModelError(
          `Unsupported LLM provider: ${provider}`,
          'Configuration',
        );
    }

    await this.instance.initialize();
  }

  static getInstance(): ILlmClient {
    if (!this.instance) {
      throw new ModelError(
        'LLM client not initialized. Call init() first.',
        'Configuration',
      );
    }
    return this.instance;
  }

  private static async createOllamaClient(): Promise<ILlmClient> {
    const config = ollamaConfigSchema.parse({
      OLLAMA_HOST: this.config.getOllamaHost(),
      OLLAMA_MODEL: this.config.getOllamaModel(),
      LLM_PROVIDER: 'ollama',
    });

    return new OllamaClient(
      {
        url: config.OLLAMA_HOST,
        model: config.OLLAMA_MODEL,
      },
      this.logger,
    );
  }

  private static async createOpenAIClient(): Promise<ILlmClient> {
    const config = openaiConfigSchema.parse({
      OPENAI_API_KEY: this.config.getOpenAIApiKey(),
      OPENAI_API_URL: this.config.getOpenAIApiURL(),
      OPENAI_MODEL: this.config.getLLMModelName(),
      LLM_PROVIDER: 'openai',
      OPENAI_TEMPERATURE: this.config.getOpenAITemperature(),
    });

    return new OpenAIClient(
      {
        apiKey: config.OPENAI_API_KEY,
        apiUrl: config.OPENAI_API_URL,
        model: config.OPENAI_MODEL,
        temperature: config.OPENAI_TEMPERATURE,
      },
      this.logger,
    );
  }
}
