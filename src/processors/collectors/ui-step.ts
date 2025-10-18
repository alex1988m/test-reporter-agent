import ts from 'typescript';
import { BaseCollector } from './base.js';
import { AppLogger } from '../../logger.js';

export class UiStepMetadataCollector extends BaseCollector {
  constructor(logger: AppLogger) {
    super(logger);
  }
  visit(node: ts.Node, sourceFile: ts.SourceFile): void {
    if (this.isStepDefinition(node)) {
      this.collectStepDefinition(node);
    }

    ts.forEachChild(node, child => this.visit(child, sourceFile));
  }

  private isStepDefinition(node: ts.Node): node is ts.CallExpression {
    if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) {
      return false;
    }
    const stepKeywords = ['Given', 'When', 'Then', 'And', 'But'];
    return stepKeywords.includes(node.expression.text);
  }

  private collectStepDefinition(node: ts.CallExpression): void {
    if (node.arguments.length === 0) return;

    const stepPattern = node.arguments[0];
    if (ts.isRegularExpressionLiteral(stepPattern)) {
      // Extract step name from regex pattern
      const words = stepPattern.text.match(/[a-zA-Z]+/g) || [];
      const stepName = words.join(' ');

      this.appendContent(`${stepName}\n`);
    }
  }
}
