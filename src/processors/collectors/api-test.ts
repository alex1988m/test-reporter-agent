import ts from 'typescript';
import { BaseCollector } from './base.js';
import { AppLogger } from '../../logger.js';

export class ApiTestMetadataCollector extends BaseCollector {
  constructor(logger: AppLogger) {
    super(logger);
  }
  private variables: string[] = [];

  visit(node: ts.Node, sourceFile: ts.SourceFile): void {
    if (ts.isVariableStatement(node)) {
      this.collectVariable(node);
    }
    if (this.isDescribeCall(node)) {
      this.collectDescribe(node);
    }

    ts.forEachChild(node, child => this.visit(child, sourceFile));
  }

  private collectVariable(node: ts.VariableStatement): void {
    node.declarationList.declarations.forEach(declaration => {
      if (ts.isIdentifier(declaration.name)) {
        this.variables.push(declaration.name.text);
      }
    });
  }

  private isDescribeCall(node: ts.Node): node is ts.CallExpression {
    return (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'describe'
    );
  }

  private collectDescribe(node: ts.CallExpression): void {
    const describeTitle = this.extractStringArgument(node.arguments[0]);
    if (!describeTitle) return;

    this.appendContent(`describe('${describeTitle}' `);
    this.collectItBlocks(node.arguments[1]);
    this.appendContent(') ');
  }

  private collectItBlocks(callbackNode: ts.Node): void {
    if (
      !ts.isArrowFunction(callbackNode) &&
      !ts.isFunctionExpression(callbackNode)
    )
      return;
    if (!ts.isBlock(callbackNode.body)) return;

    callbackNode.body.statements.forEach(statement => {
      this.processStatement(statement);
    });
  }

  private processStatement(statement: ts.Statement): void {
    if (!ts.isExpressionStatement(statement)) return;

    const expression = statement.expression;
    if (this.isItCall(expression)) {
      const itTitle = this.extractStringArgument(expression.arguments[0]);
      if (itTitle) {
        this.appendContent(`it('${itTitle}' `);
        // Process the it block's function body for assertions
        if (expression.arguments.length > 1) {
          const itCallback = expression.arguments[1];
          if (
            ts.isArrowFunction(itCallback) ||
            ts.isFunctionExpression(itCallback)
          ) {
            if (ts.isBlock(itCallback.body)) {
              const assertions = this.collectAssertions(itCallback.body);
              if (assertions.length > 0) {
                this.appendContent(`[assertions: ${assertions.join(', ')}]`);
              }
            }
          }
        }
        this.appendContent(') ');
      }
    }
  }

  private isItCall(node: ts.Node): node is ts.CallExpression {
    return (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'it'
    );
  }

  private isExpectCall(node: ts.Node): node is ts.CallExpression {
    return (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'expect'
    );
  }

  private collectAssertions(block: ts.Block): string[] {
    const assertions: string[] = [];
    const processNode = (node: ts.Node) => {
      // Check for expect calls
      if (this.isExpectCall(node)) {
        const expectArg = node.arguments[0];
        if (ts.isIdentifier(expectArg)) {
          // If the expect argument is a variable, add it
          assertions.push(expectArg.text);
        } else if (ts.isPropertyAccessExpression(expectArg)) {
          // Handle property access like results.length
          if (ts.isIdentifier(expectArg.expression)) {
            assertions.push(expectArg.expression.text);
          }
        }
      }

      // Recursively process child nodes
      node.forEachChild(child => processNode(child));
    };

    block.statements.forEach(statement => processNode(statement));
    return [...new Set(assertions)]; // Remove duplicates
  }

  private extractStringArgument(node: ts.Node): string | undefined {
    if (ts.isStringLiteral(node)) {
      return node.text;
    }
    if (
      ts.isTemplateExpression(node) ||
      ts.isNoSubstitutionTemplateLiteral(node)
    ) {
      return node.getText().slice(1, -1); // Remove backticks
    }
    return undefined;
  }
}
