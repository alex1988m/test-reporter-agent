import * as ts from 'typescript';

export interface AstParserOptions {
  sourceFile: string;
}

export class AstParser {
  private sourceFile: ts.SourceFile;

  constructor(source: string, sourceFile: string) {
    this.sourceFile = ts.createSourceFile(
      sourceFile,
      source,
      ts.ScriptTarget.Latest,
    );
  }

  findClass(className: string): ts.ClassDeclaration | undefined {
    let classNode: ts.ClassDeclaration | undefined;

    const visit = (node: ts.Node) => {
      if (ts.isClassDeclaration(node) && node.name?.text === className) {
        classNode = node;
        return;
      }
      ts.forEachChild(node, visit);
    };

    ts.forEachChild(this.sourceFile, visit);
    return classNode;
  }

  findMethod(
    classNode: ts.ClassDeclaration,
    methodName: string,
  ): ts.MethodDeclaration | undefined {
    let methodNode: ts.MethodDeclaration | undefined;

    const visit = (node: ts.Node) => {
      if (
        ts.isMethodDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.name.text === methodName
      ) {
        methodNode = node;
        return;
      }
      ts.forEachChild(node, visit);
    };

    ts.forEachChild(classNode, visit);
    return methodNode;
  }

  findFunction(functionName: string): ts.FunctionDeclaration | undefined {
    let functionNode: ts.FunctionDeclaration | undefined;

    const visit = (node: ts.Node) => {
      if (ts.isFunctionDeclaration(node) && node.name?.text === functionName) {
        functionNode = node;
        return;
      }
      ts.forEachChild(node, visit);
    };

    ts.forEachChild(this.sourceFile, visit);
    return functionNode;
  }

  getNodeText(node: ts.Node): string {
    return node.getText(this.sourceFile);
  }

  getImports(): ts.ImportDeclaration[] {
    const imports: ts.ImportDeclaration[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isImportDeclaration(node)) {
        imports.push(node);
        return;
      }
      ts.forEachChild(node, visit);
    };

    ts.forEachChild(this.sourceFile, visit);
    return imports;
  }

  getReferencedIdentifiers(node: ts.Node): Set<string> {
    const identifiers = new Set<string>();

    const visit = (node: ts.Node) => {
      if (ts.isIdentifier(node)) {
        identifiers.add(node.text);
      }
      ts.forEachChild(node, visit);
    };

    ts.forEachChild(node, visit);
    return identifiers;
  }
}
