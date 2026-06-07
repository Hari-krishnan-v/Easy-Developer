import { Injectable } from '@nestjs/common';
import { ParseResult } from '../../parser/parser.service';

@Injectable()
export class ComplexityDetector {
  analyze(content: string, parseResult: ParseResult, filePath: string) {
    const metrics: any[] = [];
    const lines = content.split('\n');

    for (const func of parseResult.functions) {
      const funcBody = lines.slice(func.startLine - 1, func.endLine).join('\n');
      const cc = this.cyclomaticComplexity(funcBody);
      const loc = func.bodyLength;
      const hv = this.halsteadVolume(funcBody);
      const mi = this.maintainabilityIndex(hv, cc, loc);

      metrics.push({
        functionName: func.name, linesOfCode: loc,
        cyclomaticComplexity: cc, maintainabilityIndex: mi, halsteadVolume: hv,
      });
    }

    if (metrics.length === 0) {
      const cc = this.cyclomaticComplexity(content);
      const hv = this.halsteadVolume(content);
      metrics.push({
        linesOfCode: lines.length, cyclomaticComplexity: cc,
        maintainabilityIndex: this.maintainabilityIndex(hv, cc, lines.length),
        halsteadVolume: hv,
      });
    }

    return metrics;
  }

  private cyclomaticComplexity(code: string): number {
    let c = 1;
    const patterns = [/\bif\b/g, /\bwhile\b/g, /\bfor\b/g, /\bcase\b/g, /\bcatch\b/g, /&&/g, /\|\|/g];
    for (const p of patterns) { c += (code.match(p) || []).length; }
    return c;
  }

  private halsteadVolume(code: string): number {
    const ops = new Set((code.match(/[+\-*/%=<>!&|^~?:]/g) || []));
    const ids = new Set((code.match(/\b[a-zA-Z_]\w*\b/g) || []));
    const n = (code.match(/[+\-*/%=<>!&|^~?:]/g) || []).length + (code.match(/\b[a-zA-Z_]\w*\b/g) || []).length;
    const eta = ops.size + ids.size;
    return eta > 0 && n > 0 ? n * Math.log2(eta) : 0;
  }

  private maintainabilityIndex(hv: number, cc: number, loc: number): number {
    const mi = 171 - 5.2 * Math.log(Math.max(hv, 1)) - 0.23 * cc - 16.2 * Math.log(Math.max(loc, 1));
    return Math.max(0, Math.min(100, (mi * 100) / 171));
  }
}
