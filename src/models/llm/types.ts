import { z } from 'zod';

export type ClientRole = 'user' | 'assistant' | 'system';

export interface ChatMessage {
  role: ClientRole;
  content: string;
}

export interface ILlmClient {
  /**
   * Initializes the client and verifies connection.
   * Should be called before any other operations.
   * @throws {ModelError} if connection cannot be established
   */
  initialize(): Promise<void>;

  /**
   * Sends a chat message and returns the response.
   */
  chat(messages: ChatMessage[]): Promise<string>;

  /**
   * Performs cleanup and shuts down any running server instances.
   */
  shutdown(): Promise<void>;
}
