import { BaseCollector } from './base.js';
import ts from 'typescript';
import { AppLogger } from '../../logger.js';

export class UiFeatureMetadataCollector extends BaseCollector {
  constructor(logger: AppLogger) {
    super(logger);
  }
  // Implement abstract visit method from BaseCollector
  visit(node: ts.Node, sourceFile: ts.SourceFile): void {
    // No TypeScript parsing needed for feature files
  }

  // Override processContent for feature files
  async processContent(filePath: string, content: string): Promise<void> {
    try {
      const lines = content.split('\n');

      let featureName = '';
      const scenarios: string[] = [];

      for (const line of lines) {
        const trimmedLine = line.trim();

        // Extract Feature name
        if (trimmedLine.startsWith('Feature:')) {
          featureName = trimmedLine.substring('Feature:'.length).trim();
          this.appendContent(`${featureName}\n`);
          continue;
        }

        // Extract Scenario names
        if (
          trimmedLine.startsWith('Scenario:') ||
          trimmedLine.startsWith('Scenario Outline:')
        ) {
          const scenarioName = trimmedLine
            .substring(trimmedLine.indexOf(':') + 1)
            .trim();
          scenarios.push(scenarioName);
        }
      }

      // Add scenarios to content
      if (scenarios.length > 0) {
        this.appendContent(`${scenarios.join('\n')}`);
      }
    } catch (error) {
      this.logger.error(`Error processing feature file ${filePath}`, { error });
      throw error;
    }
  }
}
