import ts from 'typescript';
import { BaseCollector } from './base.js';
import { AppLogger } from '../../logger.js';

export class ServiceMetadataCollector extends BaseCollector {
  constructor(logger: AppLogger) {
    super(logger);
  }
  private variables: string[] = [];
  private types: string[] = [];

  visit(node: ts.Node, sourceFile: ts.SourceFile): void {
    // TODO: tbd
    // if (ts.isVariableStatement(node)) {
    //   this.collectVariable(node);
    // }
    // if (ts.isInterfaceDeclaration(node)) {
    //   this.collectInterface(node);
    // }
    // if (ts.isTypeAliasDeclaration(node)) {
    //   this.collectTypeAlias(node);
    // }
    if (ts.isClassDeclaration(node)) {
      this.collectClass(node, sourceFile);
    }
    if (ts.isFunctionDeclaration(node)) {
      this.collectFunction(node, sourceFile);
    }

    ts.forEachChild(node, child => this.visit(child, sourceFile));
  }

  private collectFunction(
    node: ts.FunctionDeclaration,
    sourceFile: ts.SourceFile,
  ): void {
    if (!node.name) return;
    const params = node.parameters
      .map(p => (ts.isIdentifier(p.name) ? p.name.text : ''))
      .filter(Boolean)
      .join(', ');

    this.appendContent(`${node.name.text}(${params}); `);
  }

  private collectVariable(node: ts.VariableStatement): void {
    node.declarationList.declarations.forEach(declaration => {
      if (ts.isIdentifier(declaration.name)) {
        this.variables.push(declaration.name.text);
        this.appendContent(`${declaration.name.text}; `);
      }
    });
  }

  private collectInterface(node: ts.InterfaceDeclaration): void {
    if (!ts.isIdentifier(node.name)) return;

    const props = this.collectProperties(node.members);
    if (props.length > 0) {
      this.appendContent(`interface ${node.name.text} ${props.join(' ')} `);
    }
  }

  private collectTypeAlias(node: ts.TypeAliasDeclaration): void {
    if (!ts.isIdentifier(node.name) || !ts.isTypeLiteralNode(node.type)) return;

    const props = this.collectProperties(node.type.members);
    if (props.length > 0) {
      this.appendContent(`type ${node.name.text} ${props.join(' ')} `);
    }
  }

  private collectProperties(members: ts.NodeArray<ts.TypeElement>): string[] {
    return members
      .filter(ts.isPropertySignature)
      .map(member => (ts.isIdentifier(member.name) ? member.name.text : ''))
      .filter(Boolean);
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
        this.collectProperty(member, sourceFile);
      } else if (ts.isMethodDeclaration(member)) {
        this.collectMethod(member, sourceFile);
      }
    });
  }

  private collectProperty(
    prop: ts.PropertyDeclaration,
    sourceFile: ts.SourceFile,
  ): void {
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
      .join(' ');

    this.appendContent(`${method.name.text}(${params}) `);
  }
}
