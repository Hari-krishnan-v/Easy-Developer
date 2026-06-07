import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';

@Injectable()
export class ApiToInterfaceService {
  constructor(
    private readonly llm: LlmService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  async convert(
    jsonInput: string,
    language: string,
    rootName = 'Root',
  ): Promise<{ code: string; language: string }> {
    // Try LLM first
    try {
      const prompt = this.promptTemplate.render('api-to-interface', {
        jsonInput,
        language,
        rootName,
      });

      const code = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.2 },
      );

      return { code: this.extractCode(code), language };
    } catch {
      // Fallback to rule-based
      return { code: this.fallbackConvert(jsonInput, language, rootName), language };
    }
  }

  private extractCode(response: string): string {
    const codeBlockMatch = response.match(/```[\w]*\n([\s\S]*?)```/);
    return codeBlockMatch ? codeBlockMatch[1].trim() : response.trim();
  }

  private fallbackConvert(
    jsonInput: string,
    language: string,
    rootName: string,
  ): string {
    const parsed = JSON.parse(jsonInput);
    if (language === 'typescript') {
      return this.jsonToTypeScript(parsed, rootName);
    }
    return `// Fallback conversion for ${language} not yet implemented`;
  }

  private jsonToTypeScript(obj: unknown, name: string, indent = ''): string {
    if (obj === null) return `${indent}type ${name} = null;\n`;
    if (Array.isArray(obj)) {
      if (obj.length === 0) return `${indent}type ${name} = unknown[];\n`;
      const itemType = this.inferType(obj[0], `${name}Item`);
      return `${itemType}${indent}type ${name} = ${name}Item[];\n`;
    }
    if (typeof obj === 'object') {
      let result = `${indent}interface ${name} {\n`;
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        const type = this.tsType(value, this.pascalCase(key));
        result += `${indent}  ${key}: ${type};\n`;
      }
      result += `${indent}}\n`;
      return result;
    }
    return `${indent}type ${name} = ${typeof obj};\n`;
  }

  private tsType(value: unknown, name: string): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return value.length > 0 ? `${this.tsType(value[0], name)}[]` : 'unknown[]';
    if (typeof value === 'object') return name;
    return typeof value;
  }

  private inferType(value: unknown, name: string): string {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return this.jsonToTypeScript(value, name);
    }
    return '';
  }

  private pascalCase(str: string): string {
    return str.replace(/(^|_|-)(\w)/g, (_, __, c) => c.toUpperCase());
  }
}
