import { Tiktoken } from 'tiktoken/lite';
import cl100k_base from 'tiktoken/encoders/cl100k_base.json' with { type: 'json' };
import { PreTrainedTokenizer } from '@huggingface/transformers';
import { AppLogger } from '../../logger.js';

export class Tokenizer {
  private customTokenizer: Tiktoken;

  constructor(
    private maxTokens: number,
    private modelTokenizer: PreTrainedTokenizer,
    private readonly logger: AppLogger,
  ) {
    try {
      this.customTokenizer = new Tiktoken(
        cl100k_base.bpe_ranks,
        cl100k_base.special_tokens,
        cl100k_base.pat_str,
      );
      this.logger.info('Tokenizer initialized.');
    } catch (error) {
      this.logger.error('Failed to initialize tokenizer', { error });
      throw error;
    }
  }

  encode(text: string): number[] {
    try {
      return Array.from(this.customTokenizer.encode(text));
    } catch (error) {
      this.logger.error('Encoding failed', { error });
      throw error;
    }
  }

  decode(tokens: number[]): string {
    try {
      const uint32Tokens = new Uint32Array(tokens);
      const byteArray = this.customTokenizer.decode(uint32Tokens);
      const decoder = new TextDecoder('utf-8');
      return decoder.decode(byteArray);
    } catch (error) {
      this.logger.error('Decoding failed', { error });
      throw error;
    }
  }

  splitIntoChunks(text: string): string[] {
    if (this.modelTokenizer.encode(text).length >= this.maxTokens) {
      const tokens = this.encode(text);
      const chunks: string[] = [];
      for (let i = 0; i < tokens.length; i += this.maxTokens) {
        const chunkTokens = tokens.slice(i, i + this.maxTokens);
        const chunkText = this.decode(chunkTokens);
        chunks.push(chunkText);
      }
      return chunks;
    } else {
      return [text];
    }
  }

  free() {
    try {
      this.customTokenizer.free();
      this.logger.info('Tokenizer resources freed.');
    } catch (error) {
      this.logger.error('Failed to free tokenizer resources', { error });
    }
  }
}
