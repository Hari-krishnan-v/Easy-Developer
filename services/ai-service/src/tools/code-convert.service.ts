import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';

@Injectable()
export class CodeConvertService {
  constructor(
    private readonly llm: LlmService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  async convert(
    code: string,
    fromLanguage: string,
    toLanguage: string,
  ): Promise<{ code: string; fromLanguage: string; toLanguage: string; notes?: string[] }> {
    try {
      const prompt = this.promptTemplate.render('code-convert', {
        code,
        fromLanguage,
        toLanguage,
      });

      const result = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.2 },
      );

      return {
        code: this.extractCode(result),
        fromLanguage,
        toLanguage,
      };
    } catch (err) {
      console.error('Code convert LLM error:', err);
      // Fallback: basic syntax transforms for common conversions
      return {
        code: this.fallbackConvert(code, fromLanguage, toLanguage),
        fromLanguage,
        toLanguage,
        notes: ['LLM unavailable — used rule-based conversion. Install Ollama for better results.'],
      };
    }
  }

  private fallbackConvert(code: string, from: string, to: string): string {
    // Basic syntax-level transforms
    let result = code;

    if ((from === 'javascript' || from === 'typescript') && to === 'python') {
      result = result
        .replace(/const |let |var /g, '')
        .replace(/;$/gm, '')
        .replace(/\{/g, ':')
        .replace(/\}/g, '')
        .replace(/===|==/g, '==')
        .replace(/!==|!=/g, '!=')
        .replace(/console\.log/g, 'print')
        .replace(/\/\/(.*)/g, '#$1')
        .replace(/true/g, 'True')
        .replace(/false/g, 'False')
        .replace(/null|undefined/g, 'None')
        .replace(/function\s+(\w+)\s*\((.*?)\)\s*:/g, 'def $1($2):')
        .replace(/=>\s*:/g, ':');
    } else if (from === 'python' && (to === 'javascript' || to === 'typescript')) {
      result = result
        .replace(/#(.*)/g, '//$1')
        .replace(/print\(/g, 'console.log(')
        .replace(/True/g, 'true')
        .replace(/False/g, 'false')
        .replace(/None/g, 'null')
        .replace(/def (\w+)\((.*?)\):/g, 'function $1($2) {')
        .replace(/elif/g, '} else if')
        .replace(/else:/g, '} else {');
    } else {
      result = `// Auto-conversion from ${from} to ${to} requires an LLM.\n// Please install Ollama and pull a code model.\n// Original code:\n\n${code}`;
    }

    return result;
  }

  private extractCode(response: string): string {
    const codeBlockMatch = response.match(/```[\w]*\n([\s\S]*?)```/);
    return codeBlockMatch ? codeBlockMatch[1].trim() : response.trim();
  }
}
