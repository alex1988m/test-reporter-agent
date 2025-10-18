import ts from 'typescript';
import { BaseCollector } from './base.js';
import { AppLogger } from '../../logger.js';

export class UiPageMetadataCollector extends BaseCollector {
  constructor(logger: AppLogger) {
    super(logger);
  }
  visit(node: ts.Node, sourceFile: ts.SourceFile): void {
    if (ts.isClassDeclaration(node)) {
      this.collectClass(node, sourceFile);
    }

    ts.forEachChild(node, child => this.visit(child, sourceFile));
  }

  private collectClass(
    node: ts.ClassDeclaration,
    sourceFile: ts.SourceFile,
  ): void {
    if (!node.name) return;

    this.appendContent(`class ${node.name.text} `);
    this.collectClassMembers(node.members, sourceFile);
    this.appendContent(' ');
  }

  private collectClassMembers(
    members: ts.NodeArray<ts.ClassElement>,
    sourceFile: ts.SourceFile,
  ): void {
    members.forEach(member => {
      if (ts.isPropertyDeclaration(member)) {
        this.collectProperty(member);
      } else if (ts.isMethodDeclaration(member)) {
        this.collectMethod(member, sourceFile);
      } else if (ts.isGetAccessor(member)) {
        this.collectGetter(member);
      }
    });
  }

  private collectProperty(prop: ts.PropertyDeclaration): void {
    if (!ts.isIdentifier(prop.name)) return;
    this.appendContent(`${prop.name.text} `);
  }

  private collectMethod(
    method: ts.MethodDeclaration,
    sourceFile: ts.SourceFile,
  ): void {
    if (!ts.isIdentifier(method.name)) return;

    const params = method.parameters
      .map(p => (ts.isIdentifier(p.name) ? p.name.text : ''))
      .filter(Boolean)
      .join(', ');

    this.appendContent(`${method.name.text}(${params}) `);
  }

  private collectGetter(getter: ts.GetAccessorDeclaration): void {
    if (!ts.isIdentifier(getter.name)) return;
    this.appendContent(`get ${getter.name.text}() `);
  }
}
