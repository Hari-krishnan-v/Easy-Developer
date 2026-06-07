import { Injectable } from '@nestjs/common';

export interface ParsedFunction {
  name: string;
  startLine: number;
  endLine: number;
  params: string[];
  bodyLength: number;
}

export interface ParsedClass {
  name: string;
  startLine: number;
  endLine: number;
  members: string[];
  methods: ParsedFunction[];
}

export interface ParseResult {
  functions: ParsedFunction[];
  classes: ParsedClass[];
  imports: string[];
  exports: string[];
}

@Injectable()
export class ParserService {
  parse(content: string, language: string): ParseResult {
    switch (language) {
      case 'typescript':
      case 'javascript':
        return this.parseTypeScript(content);
      case 'python':
        return this.parsePython(content);
      default:
        return { functions: [], classes: [], imports: [], exports: [] };
    }
  }

  private parseTypeScript(content: string): ParseResult {
    const lines = content.split('\n');
    const functions: ParsedFunction[] = [];
    const classes: ParsedClass[] = [];
    const imports: string[] = [];
    const exports: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const importMatch = line.match(/import\s+.*from\s+['"](.+)['"]/);
      if (importMatch) imports.push(importMatch[1]);
      if (line.match(/^export\s+(default\s+)?/)) exports.push(line.trim());

      const funcMatch = line.match(/(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)/);
      if (funcMatch) {
        const endLine = this.findBlockEnd(lines, i);
        functions.push({
          name: funcMatch[1], startLine: i + 1, endLine: endLine + 1,
          params: funcMatch[2].split(',').map((p) => p.trim()).filter(Boolean),
          bodyLength: endLine - i,
        });
      }

      const classMatch = line.match(/(?:export\s+)?class\s+(\w+)/);
      if (classMatch) {
        const endLine = this.findBlockEnd(lines, i);
        classes.push({
          name: classMatch[1], startLine: i + 1, endLine: endLine + 1,
          members: [], methods: [],
        });
      }
    }
    return { functions, classes, imports, exports };
  }

  private parsePython(content: string): ParseResult {
    const lines = content.split('\n');
    const functions: ParsedFunction[] = [];
    const imports: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const importMatch = line.match(/^(?:from\s+(\S+)\s+)?import\s+(.+)/);
      if (importMatch) imports.push(importMatch[1] || importMatch[2]);

      const funcMatch = line.match(/^(\s*)def\s+(\w+)\s*\(([^)]*)\)/);
      if (funcMatch) {
        const indent = funcMatch[1].length;
        let endLine = i;
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim() === '') continue;
          if ((lines[j].match(/^(\s*)/)?.[1]?.length || 0) <= indent) break;
          endLine = j;
        }
        functions.push({
          name: funcMatch[2], startLine: i + 1, endLine: endLine + 1,
          params: funcMatch[3].split(',').map((p) => p.trim()).filter(Boolean),
          bodyLength: endLine - i,
        });
      }
    }
    return { functions, classes: [], imports, exports: [] };
  }

  private findBlockEnd(lines: string[], startLine: number): number {
    let braceCount = 0;
    let started = false;
    for (let i = startLine; i < lines.length; i++) {
      for (const char of lines[i]) {
        if (char === '{') { braceCount++; started = true; }
        else if (char === '}') { braceCount--; if (started && braceCount === 0) return i; }
      }
    }
    return Math.min(startLine + 50, lines.length - 1);
  }
}
