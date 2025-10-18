import ts from 'typescript';
import { BaseCollector } from './base.js';
import { TestContext } from '../../types/global.js';

interface TestBlockLocation {
  startLine: number;
  endLine: number;
  code: string;
  lines: string[];
}

type PartialTestContext = Pick<
  TestContext,
  'line' | 'code' | 'errorExpression'
>;

interface BlockVisitor {
  visitNode(node: ts.Node): void;
  getTestBlock(): TestBlockLocation | null;
  getHooks(): TestBlockLocation[];
  getPreconditions(): TestBlockLocation[];
}

class TestNodeVisitor implements BlockVisitor {
  private testBlock: TestBlockLocation | null = null;
  private hooks: TestBlockLocation[] = [];
  private preconditions: TestBlockLocation[] = [];
  private readonly targetLine: number;

  private static readonly IDENTIFIERS = new Set([
    'it',
    'before',
    'beforeEach',
    'beforeAll',
  ]);

  constructor(
    private readonly sourceFile: ts.SourceFile,
    targetLine: number,
  ) {
    this.targetLine = targetLine;
  }

  visitNode(node: ts.Node): void {
    if (this.isTestExpression(node)) {
      const block = this.createBlock(node);
      this.classifyBlock(node, block);
    }

    ts.forEachChild(node, child => this.visitNode(child));
  }

  private isTestExpression(node: ts.Node): node is ts.CallExpression {
    if (!ts.isCallExpression(node)) return false;
    const identifier = node.expression;
    return (
      ts.isIdentifier(identifier) &&
      TestNodeVisitor.IDENTIFIERS.has(identifier.text)
    );
  }

  private createBlock(node: ts.CallExpression): TestBlockLocation {
    const start =
      this.sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    const end =
      this.sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
    const fullStart =
      this.sourceFile.getLineAndCharacterOfPosition(node.pos).line + 1;
    const content = this.sourceFile.text.slice(node.pos, node.end);
    const lines = content.split('\n');
    const linesWithNumbers = lines.map(
      (line, index) => `${fullStart + index}| ${line.trim()}`,
    );

    return {
      startLine: start,
      endLine: end,
      code: content.trim(),
      lines: linesWithNumbers,
    };
  }

  private classifyBlock(
    node: ts.CallExpression,
    block: TestBlockLocation,
  ): void {
    const identifier = node.expression as ts.Identifier;
    const title = node.arguments[0]?.getText() || '';
    const isInTargetRange =
      block.startLine <= this.targetLine && block.endLine >= this.targetLine;

    if (isInTargetRange) {
      this.testBlock = block;
    } else if (identifier.text.startsWith('before')) {
      this.hooks.push(block);
    } else if (identifier.text === 'it' && this.isPrecondition(title)) {
      this.preconditions.push(block);
    }
  }

  private isPrecondition(title: string): boolean {
    const cleanTitle = title.replace(/^['"]/, '').trim();
    return /^(Before|Precondition)/.test(cleanTitle);
  }

  getTestBlock(): TestBlockLocation | null {
    return this.testBlock;
  }
  getHooks(): TestBlockLocation[] {
    return this.hooks;
  }
  getPreconditions(): TestBlockLocation[] {
    return this.preconditions;
  }
}

export class TestBlockCollector extends BaseCollector {
  visit(node: ts.Node, sourceFile: ts.SourceFile): void {
    // Base visit implementation - actual traversal handled by TestNodeVisitor
  }

  async extractTestBlock(
    content: string,
    errorLine: number,
  ): Promise<PartialTestContext | null> {
    const sourceFile = ts.createSourceFile(
      'temp.ts',
      content,
      ts.ScriptTarget.Latest,
      true,
    );

    const visitor = new TestNodeVisitor(sourceFile, errorLine);
    visitor.visitNode(sourceFile);

    const block = visitor.getTestBlock();
    const hooks = visitor.getHooks();
    const preconditions = visitor.getPreconditions();

    if (!block) return null;

    const errorExpression = this.extractErrorExpression(block.lines, errorLine);

    return this.assembleContext(
      block,
      hooks,
      preconditions,
      errorLine,
      errorExpression,
    );
  }

  private assembleContext(
    block: TestBlockLocation,
    hooks: TestBlockLocation[],
    preconditions: TestBlockLocation[],
    errorLine: number,
    errorExpression: string,
  ): PartialTestContext {
    const contextCode = [...hooks, ...preconditions, block]
      .map(b => b.lines.join('\n'))
      .join('\n');

    return {
      line: errorLine,
      code: contextCode,
      errorExpression: errorExpression || '',
    };
  }

  private extractErrorExpression(lines: string[], errorLine: number): string {
    const errorLineIndex = lines.findIndex(line =>
      line.includes(`${errorLine}|`),
    );

    return errorLineIndex === -1 ? '' : lines[errorLineIndex].trim();
  }
}
