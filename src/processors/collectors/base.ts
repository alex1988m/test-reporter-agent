import ts from 'typescript';
import { AppLogger } from '../../logger.js';

export abstract class BaseCollector {
  constructor(protected readonly logger: AppLogger) {}
  protected content: string = '';

  abstract visit(node: ts.Node, sourceFile: ts.SourceFile): void;

  getContent(): string {
    try {
      return this.content;
    } catch (error) {
      this.logger.error('Error getting collector content', { error });
      throw error;
    } finally {
      this.content = '';
    }
  }

  protected appendContent(text: string): void {
    this.content += text;
  }
}
