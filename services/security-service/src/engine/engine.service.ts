import { Injectable } from '@nestjs/common';

interface SecurityRule {
  id: string; category: string; severity: string; title: string;
  description: string; pattern: RegExp; languages: string[]; remediation: string;
}

@Injectable()
export class SecurityEngineService {
  private readonly rules: SecurityRule[] = [
    { id: 'SEC-001', category: 'secrets', severity: 'critical', title: 'Hardcoded API Key',
      description: 'Potential API key found in source code',
      pattern: /(?:api[_-]?key|apikey)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/gi,
      languages: ['typescript', 'javascript', 'python', 'java', 'go'],
      remediation: 'Move API keys to environment variables.' },
    { id: 'SEC-002', category: 'secrets', severity: 'critical', title: 'Hardcoded Password',
      description: 'Potential password found in source code',
      pattern: /(?:password|passwd|pwd)\s*[:=]\s*['"][^'"]{8,}['"]/gi,
      languages: ['typescript', 'javascript', 'python', 'java', 'go'],
      remediation: 'Never hardcode passwords. Use environment variables.' },
    { id: 'SEC-003', category: 'secrets', severity: 'high', title: 'Hardcoded Token',
      description: 'Potential token or secret found',
      pattern: /(?:token|secret|private[_-]?key)\s*[:=]\s*['"][A-Za-z0-9_\-/.+=]{20,}['"]/gi,
      languages: ['typescript', 'javascript', 'python', 'java', 'go'],
      remediation: 'Move tokens to environment variables.' },
    { id: 'SEC-010', category: 'injection', severity: 'high', title: 'SQL String Concatenation',
      description: 'SQL query built using string concatenation',
      pattern: /(?:query|execute|sql)\s*\(\s*['"`](?:SELECT|INSERT|UPDATE|DELETE).*\+/gi,
      languages: ['typescript', 'javascript', 'python', 'java'],
      remediation: 'Use parameterized queries.' },
    { id: 'SEC-011', category: 'injection', severity: 'critical', title: 'eval() Usage',
      description: 'Use of eval() can lead to code injection',
      pattern: /\beval\s*\(/g,
      languages: ['typescript', 'javascript', 'python'],
      remediation: 'Avoid eval(). Use JSON.parse() or safer alternatives.' },
    { id: 'SEC-020', category: 'xss', severity: 'high', title: 'innerHTML Assignment',
      description: 'Direct innerHTML assignment can lead to XSS',
      pattern: /\.innerHTML\s*=/g,
      languages: ['typescript', 'javascript'],
      remediation: 'Use textContent or DOMPurify.' },
    { id: 'SEC-021', category: 'xss', severity: 'medium', title: 'dangerouslySetInnerHTML',
      description: 'React dangerouslySetInnerHTML can lead to XSS',
      pattern: /dangerouslySetInnerHTML/g,
      languages: ['typescript', 'javascript'],
      remediation: 'Sanitize input with DOMPurify.' },
  ];

  scan(content: string, language: string, filePath: string) {
    const findings: any[] = [];
    const lines = content.split('\n');

    for (const rule of this.rules) {
      if (!rule.languages.includes(language)) continue;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.trim().startsWith('//') || line.trim().startsWith('#')) continue;
        rule.pattern.lastIndex = 0;
        if (rule.pattern.test(line)) {
          findings.push({
            ruleId: rule.id, category: rule.category, severity: rule.severity,
            title: rule.title, description: rule.description,
            filePath, line: i + 1, codeSnippet: line.trim(), remediation: rule.remediation,
          });
        }
      }
    }
    return findings;
  }
}
