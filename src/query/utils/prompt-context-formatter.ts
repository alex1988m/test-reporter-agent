import { InitialContext } from '../types.js';
import { TestContext, ResultChunk } from '../../types/global.js';

/**
 * Utility class for formatting initial and additional context in a consistent way
 */
export class PromptContextFormatter {
  /**
   * Formats the initial context including test and services context
   */
  public static formatInitialContext(context?: InitialContext): string {
    if (!context) {
      return '- Initial Context: Not provided.';
    }

    const parts: string[] = ['- Initial Context:'];

    // Format test context if available
    if (context.testContext) {
      parts.push(this.formatTestContext(context.testContext));
    } else {
      parts.push('  Test Context: Not provided.');
    }

    // Format services context if available
    if (context.servicesContext?.length) {
      parts.push(
        ...context.servicesContext.map((ctx, index) =>
          this.formatServiceContext(ctx, index + 1),
        ),
      );
    } else {
      parts.push('  Services Context: Not provided.');
    }

    return parts.join('\n');
  }

  /**
   * Formats the additional context from previous tool calls
   */
  public static formatAdditionalContext(contexts?: string[]): string {
    if (!contexts?.length) {
      return '- Additional Context: Not provided.';
    }

    const formattedItems = contexts
      .map(
        (context, index) =>
          `  Context Item ${index + 1}:\n  \`\`\`\n  ${context.replace(
            /`/g,
            '\\`',
          )}\n  \`\`\``,
      )
      .join('\n\n');

    return `- Additional Context (from previous tool calls):\n${formattedItems}`;
  }

  /**
   * Formats a single test context entry
   */
  private static formatTestContext(testContext: TestContext): string {
    const parts = ['  Test Context:'];

    parts.push(`    File: ${testContext.file}:${testContext.line}`);

    if (testContext.suiteName) {
      parts.push(`    Suite: ${testContext.suiteName}`);
    }

    if (testContext.testName) {
      parts.push(`    Test: ${testContext.testName}`);
    }

    if (testContext.errorExpression) {
      parts.push(`    Error Expression: ${testContext.errorExpression}`);
    }

    parts.push(
      `    Code Snippet:\n    \`\`\`\n${testContext.code
        .split('\n')
        .map(line => `    ${line.replace(/`/g, '\\`')}`)
        .join('\n')}\n    \`\`\``,
    );

    return parts.join('\n');
  }

  /**
   * Formats a single service context entry
   */
  private static formatServiceContext(ctx: ResultChunk, index: number): string {
    return [
      `  Service Context Item ${index}:`,
      `    File: ${ctx.file}`,
      `    Score: ${ctx.score}`,
      `    Content:\n    \`\`\`\n${ctx.content
        .split('\n')
        .map(line => `    ${line.replace(/`/g, '\\`')}`)
        .join('\n')}\n    \`\`\``,
    ].join('\n');
  }
}