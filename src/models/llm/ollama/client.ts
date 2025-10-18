import { Ollama } from 'ollama';
import { ILlmClient, ChatMessage } from '../types.js';
import { OllamaServer as OllamaServer } from './server.js';
import { ModelError } from '../../../errors.js';
import { AppLogger } from '../../../logger.js';

export interface OllamaClientConfig {
  url: string;
  model: string;
}

export class OllamaClient implements ILlmClient {
  private ollama: Ollama;
  private server: OllamaServer;
  private initialized = false;

  constructor(
    private config: OllamaClientConfig,
    private readonly logger: AppLogger,
  ) {
    this.ollama = new Ollama({ host: config.url });
    this.server = new OllamaServer(config.url);
  }

  async initialize(): Promise<void> {
    try {
      await this.server.ensureRunning();
      this.initialized = true;
    } catch (error) {
      throw new ModelError(
        error instanceof Error
          ? error.message
          : 'Failed to initialize Ollama client',
        'Ollama',
      );
    }
  }

  async isReady(): Promise<boolean> {
    return this.initialized;
  }

  async shutdown(): Promise<void> {
    if (this.initialized) {
      await this.server.stopServer();
      this.initialized = false;
    }
  }

  async chat(messages: ChatMessage[]): Promise<string> {
    if (!this.initialized) {
      throw new ModelError(
        'Client not initialized. Call initialize() first.',
        'Ollama',
      );
    }

    this.validateMessages(messages);

    try {
      const stream = await this.ollama.chat({
        model: this.config.model,
        messages,
        stream: true,
      });
      // TODO: uncomment for debug purpose
      this.logger.debug('Starting Ollama chat stream');
      let response = '';
      for await (const part of stream) {
        const content = part.message.content;
        response += content;
        // process.stdout.write(content);
      }
      // TODO: uncomment for debug purpose
      this.logger.debug('Completed Ollama chat stream');
      return response;
    } catch (error) {
      throw new ModelError(
        error instanceof Error ? error.message : 'Unknown error occurred',
        'Ollama',
        { messages: messages.map(m => ({ role: m.role })) },
      );
    }
  }

  private validateMessages(messages: ChatMessage[]): void {
    if (!messages?.length) {
      throw new ModelError('Messages array cannot be empty.', 'Ollama');
    }

    for (const message of messages) {
      if (
        !message.role ||
        !['user', 'assistant', 'system'].includes(message.role)
      ) {
        throw new ModelError('Invalid message role.', 'Ollama', {
          role: message.role,
        });
      }
      if (!message.content?.trim()) {
        throw new ModelError('Message content cannot be empty.', 'Ollama');
      }
    }
  }
}
