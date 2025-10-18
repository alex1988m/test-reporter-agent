import OpenAI from 'openai';
import { AppLogger } from '../../../logger.js';
import { ILlmClient, ChatMessage } from '../types.js';
import { ModelError } from '../../../errors.js';

export interface OpenAIClientConfig {
  apiKey: string;
  apiUrl: string;
  model: string;
  temperature?: number;
}

export class OpenAIClient implements ILlmClient {
  private client: OpenAI;
  private initialized = false;

  constructor(
    private config: OpenAIClientConfig,
    private readonly logger: AppLogger,
  ) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.apiUrl,
    });
  }

  async initialize(): Promise<void> {
    try {
      // Test connection by making a simple models request
      await this.client.models.list();
      this.initialized = true;
    } catch (error) {
      throw new ModelError(
        error instanceof Error
          ? error.message
          : 'Failed to initialize OpenAI client',
        'OpenAI',
      );
    }
  }

  async shutdown(): Promise<void> {
    if (this.initialized) {
      // No server cleanup needed for OpenAI
      this.initialized = false;
    }
  }

  async chat(messages: ChatMessage[]): Promise<string> {
    this.validateMessages(messages);

    if (!this.initialized) {
      throw new ModelError(
        'Client not initialized. Call initialize() first.',
        'OpenAI',
      );
    }

    try {
      const stream = await this.client.chat.completions.create({
        model: this.config.model,
        messages,
        stream: true,
        temperature: this.config.temperature ?? 0.2,
      });
      // TODO: uncomment for debug purpose
      this.logger.debug('Starting OpenAI chat stream');
      let response = '';
      for await (const part of stream) {
        const content = part.choices[0]?.delta?.content;
        if (content) {
          response += content;
          // process.stdout.write(content);
        }
      }
      // TODO: uncomment for debug purpose
      this.logger.debug('Completed OpenAI chat stream');
      return response;
    } catch (error) {
      throw new ModelError(
        error instanceof Error ? error.message : 'Unknown error occurred',
        'OpenAI',
        { messages: messages.map(m => ({ role: m.role })) },
      );
    }
  }

  private validateMessages(messages: ChatMessage[]): void {
    if (!messages?.length) {
      throw new ModelError('Messages array cannot be empty.', 'OpenAI');
    }

    for (const message of messages) {
      if (
        !message.role ||
        !['user', 'assistant', 'system'].includes(message.role)
      ) {
        throw new ModelError('Invalid message role.', 'OpenAI', {
          role: message.role,
        });
      }
      if (!message.content?.trim()) {
        throw new ModelError('Message content cannot be empty.', 'OpenAI');
      }
    }
  }
}
