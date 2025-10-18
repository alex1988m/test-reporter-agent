import * as path from 'path';
import fs from 'fs/promises';
import { TestBlockCollector } from '../collectors/test-block.js';
import { TestContext } from '../../types/global.js';
import { Config } from '../../config/config.js';

interface StackTraceLocation {
  file: string;
  line: number;
}

import { AppLogger } from '../../logger.js';

export class TestContextExtractor {
  private collector: TestBlockCollector;
  private readonly config: Config;

  constructor(private readonly logger: AppLogger, config: Config) {
    this.config = config;
    this.collector = new TestBlockCollector(this.logger);
  }

  async extractFromStackTrace(
    stack: string,
  ): Promise<Partial<TestContext> | null> {
    const testLocations = this.parseStackTrace(stack);

    for (const location of testLocations) {
      try {
        const content = await fs.readFile(location.file, 'utf-8');
        const block = await this.collector.extractTestBlock(
          content,
          location.line,
        );

        if (block) {
          return {
            ...block,
            file: location.file,
          };
        }
      } catch (error) {
        console.error(
          `Failed to process ${location.file} at line ${location.line}:`,
          error,
        );
        continue;
      }
    }

    return null;
  }

  private parseStackTrace(stack: string): StackTraceLocation[] {
    return stack
      .split('\n')
      .filter(line => line.includes('.test.ts:'))
      .map(traceLine => {
        const match = traceLine.match(/([^\s]+\.test\.ts):(\d+)/);
        if (!match) return null;
        const filePath = match[1].replace(/^\(/, ''); // Remove leading parenthesis if present

        const lineNumber = match[2];
        const parsedLine = parseInt(lineNumber, 10);

        if (isNaN(parsedLine)) return null;

        return {
          file: path.relative(
            process.cwd(),
            path.resolve(this.config.getFolderPath(), filePath),
          ),
          line: parsedLine,
        };
      })
      .filter((loc): loc is StackTraceLocation => loc !== null);
  }
}
