import { Injectable } from '@nestjs/common';
import { ParseResult } from '../../parser/parser.service';

@Injectable()
export class CodeSmellDetector {
  detect(content: string, parseResult: ParseResult, filePath: string) {
    const smells: any[] = [];
    const lines = content.split('\n');

    for (const func of parseResult.functions) {
      if (func.bodyLength > 30) {
        smells.push({
          line: func.startLine, endLine: func.endLine,
          type: 'long_method', severity: func.bodyLength > 60 ? 'error' : 'warning',
          message: `Function '${func.name}' has ${func.bodyLength} lines (threshold: 30)`,
          suggestion: 'Consider breaking this function into smaller functions.',
        });
      }
    }

    let nestingLevel = 0;
    for (let i = 0; i < lines.length; i++) {
      nestingLevel += (lines[i].match(/\{/g) || []).length - (lines[i].match(/\}/g) || []).length;
      if (nestingLevel > 4) {
        smells.push({
          line: i + 1, type: 'deep_nesting', severity: 'warning',
          message: `Nesting depth of ${nestingLevel} at line ${i + 1} (threshold: 4)`,
          suggestion: 'Use early returns or extract helper functions.',
        });
      }
    }

    return smells;
  }
}
