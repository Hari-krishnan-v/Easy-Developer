import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';

@Injectable()
export class ErrorDebuggerService {
  constructor(
    private readonly llm: LlmService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  async debug(
    error: string,
    stackTrace?: string,
    code?: string,
    language?: string,
  ): Promise<{ rootCause: string; explanation: string; fix: string; fixedCode?: string }> {
    try {
      const prompt = this.promptTemplate.render('error-debug', {
        error,
        stackTrace,
        code,
        language,
      });

      const result = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.3 },
      );

      return this.parseDebugResponse(result);
    } catch {
      // Fallback: pattern-match common errors
      return this.fallbackDebug(error, stackTrace, code, language);
    }
  }

  private fallbackDebug(
    error: string,
    stackTrace?: string,
    code?: string,
    language?: string,
  ): { rootCause: string; explanation: string; fix: string; fixedCode?: string } {
    const lowerErr = error.toLowerCase();

    // Common error patterns
    const patterns: { match: RegExp; rootCause: string; explanation: string; fix: string }[] = [
      {
        match: /cannot read propert(y|ies) of (undefined|null)/i,
        rootCause: 'Accessing a property on an undefined or null value',
        explanation: 'A variable is undefined/null when you try to access a property on it. This usually means the data hasn\'t loaded yet, or a function returned undefined.',
        fix: 'Add a null check before accessing the property: use optional chaining (?.) or check if the value exists before using it.',
      },
      {
        match: /is not a function/i,
        rootCause: 'Calling something that is not a function',
        explanation: 'You\'re trying to call a value as a function, but it\'s not a function. The variable might be undefined, a different type, or the import might be wrong.',
        fix: 'Check that the variable is correctly imported/defined and is actually a function. Use typeof check: if (typeof fn === "function") fn()',
      },
      {
        match: /unexpected token/i,
        rootCause: 'Syntax error — unexpected token in the code',
        explanation: 'The parser encountered a character or token it didn\'t expect. Common causes: missing brackets, commas, semicolons, or invalid JSON.',
        fix: 'Check the line mentioned in the error for missing or extra punctuation (brackets, commas, quotes).',
      },
      {
        match: /module not found|cannot find module/i,
        rootCause: 'Missing module or incorrect import path',
        explanation: 'The import references a module that doesn\'t exist or isn\'t installed.',
        fix: 'Run npm install or pnpm install to ensure dependencies are installed. Check the import path for typos.',
      },
      {
        match: /econnrefused|enotfound|network/i,
        rootCause: 'Network connection failed',
        explanation: 'The application couldn\'t connect to a remote service. The target server may be down, or the URL/port is wrong.',
        fix: 'Verify the target URL and port are correct. Check that the target service is running.',
      },
      {
        match: /permission denied|eacces/i,
        rootCause: 'Permission denied',
        explanation: 'The process doesn\'t have permission to access the requested resource (file, port, etc.).',
        fix: 'Check file/directory permissions. For ports below 1024, you may need elevated privileges.',
      },
      {
        match: /out of memory|heap/i,
        rootCause: 'Memory limit exceeded',
        explanation: 'The application ran out of available memory, usually due to a memory leak or processing too much data.',
        fix: 'Increase the memory limit (--max-old-space-size for Node.js), or optimize the code to use less memory.',
      },
      {
        match: /timeout|etimedout/i,
        rootCause: 'Operation timed out',
        explanation: 'A request or operation took too long to complete.',
        fix: 'Increase the timeout value, optimize the slow operation, or add retry logic.',
      },
    ];

    for (const pattern of patterns) {
      if (pattern.match.test(error)) {
        return {
          rootCause: pattern.rootCause,
          explanation: pattern.explanation,
          fix: pattern.fix,
        };
      }
    }

    // Generic fallback
    return {
      rootCause: error.substring(0, 200),
      explanation: `Error in ${language || 'unknown'} code. ${stackTrace ? 'Stack trace suggests the issue is in the call chain shown.' : 'No stack trace provided.'}`,
      fix: 'Install Ollama and pull a code model (e.g., deepseek-coder-v2-lite-instruct) for detailed AI-powered error analysis. Run: ollama pull deepseek-coder-v2-lite-instruct',
    };
  }

  private parseDebugResponse(response: string) {
    const sections = {
      rootCause: '',
      explanation: '',
      fix: '',
      fixedCode: undefined as string | undefined,
    };

    const rootCauseMatch = response.match(/\*\*Root Cause\*\*:?\s*([\s\S]*?)(?=\*\*|$)/i);
    const explanationMatch = response.match(/\*\*Explanation\*\*:?\s*([\s\S]*?)(?=\*\*|$)/i);
    const fixMatch = response.match(/\*\*Fix\*\*:?\s*([\s\S]*?)(?=\*\*|```|$)/i);
    const codeMatch = response.match(/\*\*Fixed Code\*\*:?\s*```[\w]*\n([\s\S]*?)```/i);

    sections.rootCause = rootCauseMatch?.[1]?.trim() || response.substring(0, 200);
    sections.explanation = explanationMatch?.[1]?.trim() || '';
    sections.fix = fixMatch?.[1]?.trim() || '';
    sections.fixedCode = codeMatch?.[1]?.trim();

    return sections;
  }
}
