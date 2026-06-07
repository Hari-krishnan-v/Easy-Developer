import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';

@Injectable()
export class SnippetGeneratorService {
  constructor(
    private readonly llm: LlmService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  async generate(
    description: string,
    language: string,
    framework?: string,
  ): Promise<{ code: string; language: string; explanation: string }> {
    try {
      const prompt = this.promptTemplate.render('snippet-generate', {
        description,
        language,
        framework,
      });

      const result = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.4 },
      );

      const code = this.extractCode(result);
      const explanation = result.replace(/```[\w]*\n[\s\S]*?```/g, '').trim();

      return { code, language, explanation };
    } catch {
      return {
        code: `// Snippet generation requires an LLM.\n// Install Ollama: https://ollama.ai\n// Then run: ollama pull deepseek-coder-v2-lite-instruct\n\n// Requested: ${description}\n// Language: ${language}${framework ? `\n// Framework: ${framework}` : ''}`,
        language,
        explanation: 'LLM unavailable — install Ollama for AI-powered snippet generation.',
      };
    }
  }

  private extractCode(response: string): string {
    const codeBlockMatch = response.match(/```[\w]*\n([\s\S]*?)```/);
    return codeBlockMatch ? codeBlockMatch[1].trim() : response.trim();
  }
}
