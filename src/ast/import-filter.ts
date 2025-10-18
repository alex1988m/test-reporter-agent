import * as ts from 'typescript';
import { AstParser } from './parser.js';

export interface ImportDeclaration {
  source: string;
  specifiers: string[];
}

export class ImportFilter {
  private parser: AstParser;

  constructor(source: string, sourceFile: string) {
    this.parser = new AstParser(source, sourceFile);
  }

  filterImportsForNode(node: ts.Node): ImportDeclaration[] {
    const usedIdentifiers = this.parser.getReferencedIdentifiers(node);
    const allImports = this.parser.getImports();

    return allImports
      .map(importDecl => this.processImport(importDecl, usedIdentifiers))
      .filter((decl): decl is ImportDeclaration => decl !== null);
  }

  private processImport(
    importDecl: ts.ImportDeclaration,
    usedIdentifiers: Set<string>,
  ): ImportDeclaration | null {
    const sourceText = this.getImportSource(importDecl);
    if (!sourceText) return null;

    const specifiers = this.getUsedSpecifiers(importDecl, usedIdentifiers);
    return specifiers.length > 0 ? { source: sourceText, specifiers } : null;
  }

  private getImportSource(importDecl: ts.ImportDeclaration): string | null {
    if (ts.isStringLiteral(importDecl.moduleSpecifier)) {
      return importDecl.moduleSpecifier.text;
    }
    return null;
  }

  private getUsedSpecifiers(
    importDecl: ts.ImportDeclaration,
    usedIdentifiers: Set<string>,
  ): string[] {
    const specifiers: string[] = [];
    const importClause = importDecl.importClause;

    if (!importClause) return specifiers;

    // Handle default import
    if (importClause.name && usedIdentifiers.has(importClause.name.text)) {
      specifiers.push('default');
    }

    // Handle named imports
    const namedBindings = importClause.namedBindings;
    if (namedBindings) {
      if (ts.isNamespaceImport(namedBindings)) {
        if (usedIdentifiers.has(namedBindings.name.text)) {
          specifiers.push('*');
        }
      } else if (ts.isNamedImports(namedBindings)) {
        namedBindings.elements.forEach(element => {
          const importName = element.propertyName?.text || element.name.text;
          if (usedIdentifiers.has(element.name.text)) {
            specifiers.push(importName);
          }
        });
      }
    }

    return specifiers;
  }
}

export const createFilteredCode = (
  node: ts.Node,
  imports: ImportDeclaration[],
  sourceFile: ts.SourceFile,
): string => {
  const importStatements = imports.map(imp => {
    if (imp.specifiers.includes('*')) {
      return `import * as ${imp.source.split('/').pop()} from '${imp.source}';`;
    }
    if (imp.specifiers.includes('default')) {
      return `import ${imp.source.split('/').pop()} from '${imp.source}';`;
    }
    return `import { ${imp.specifiers.join(', ')} } from '${imp.source}';`;
  });

  const nodeText = node.getText(sourceFile);
  return [...importStatements, '', nodeText].join('\n');
};
