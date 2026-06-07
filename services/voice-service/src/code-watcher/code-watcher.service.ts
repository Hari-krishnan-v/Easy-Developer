import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as chokidar from 'chokidar';
import * as fs from 'fs';
import * as path from 'path';

interface FileSnapshot {
  content: string;
  timestamp: number;
}

interface CodeIssue {
  line: number;
  severity: 'info' | 'warning' | 'error';
  message: string;
  suggestion?: string;
}

@Injectable()
export class CodeWatcherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CodeWatcherService.name);
  private watcher: chokidar.FSWatcher | null = null;
  private readonly ollamaUrl: string;
  private readonly model: string;
  private fileSnapshots = new Map<string, FileSnapshot>();
  private debounceTimers = new Map<string, NodeJS.Timeout>();
  private enabled = false;
  private watchPaths: string[];
  private onAnalysisCallback: ((analysis: any) => void) | null = null;

  private readonly WATCH_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.rs'];
  private readonly IGNORE_PATTERNS = [
    '**/node_modules/**',
    '**/.next/**',
    '**/dist/**',
    '**/.git/**',
    '**/*.lock',
    '**/coverage/**',
    '**/.turbo/**',
  ];
  private readonly DEBOUNCE_MS = 2000;

  constructor(private readonly config: ConfigService) {
    this.ollamaUrl = this.config.get<string>('OLLAMA_BASE_URL', 'http://localhost:11434');
    this.model = this.config.get<string>('GENERAL_MODEL', 'qwen2.5-coder:1.5b');
    const pathsEnv = this.config.get<string>('AGENT_WATCH_PATHS', '');
    this.watchPaths = pathsEnv ? pathsEnv.split(',').map(p => p.trim()) : [];
    this.enabled = this.config.get<string>('AGENT_PROACTIVE_ENABLED', 'false') === 'true';
  }

  onModuleInit() {
    if (this.enabled && this.watchPaths.length > 0) {
      this.startWatching(this.watchPaths);
    }
  }

  onModuleDestroy() {
    this.stopWatching();
  }

  onAnalysis(callback: (analysis: any) => void) {
    this.onAnalysisCallback = callback;
  }

  setWatchPaths(paths: string[]) {
    this.watchPaths = paths;
    if (this.watcher) {
      this.stopWatching();
    }
    if (paths.length > 0) {
      this.startWatching(paths);
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopWatching();
    } else if (this.watchPaths.length > 0) {
      this.startWatching(this.watchPaths);
    }
  }

  startWatching(paths: string[]) {
    if (this.watcher) {
      this.stopWatching();
    }

    const validPaths = paths.filter(p => {
      try {
        return fs.existsSync(p);
      } catch {
        return false;
      }
    });

    if (validPaths.length === 0) {
      this.logger.warn('No valid watch paths found');
      return;
    }

    this.logger.log(`Starting code watcher on: ${validPaths.join(', ')}`);

    this.watcher = chokidar.watch(validPaths, {
      ignored: this.IGNORE_PATTERNS,
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 500,
        pollInterval: 100,
      },
    });

    this.watcher.on('change', (filePath: string) => {
      const ext = path.extname(filePath);
      if (!this.WATCH_EXTENSIONS.includes(ext)) return;
      this.handleFileChange(filePath);
    });

    this.watcher.on('error', (error: unknown) => {
      this.logger.error(`Watcher error: ${error instanceof Error ? error.message : error}`);
    });
  }

  stopWatching() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();
  }

  private handleFileChange(filePath: string) {
    // Debounce per file
    const existing = this.debounceTimers.get(filePath);
    if (existing) clearTimeout(existing);

    this.debounceTimers.set(
      filePath,
      setTimeout(() => {
        this.debounceTimers.delete(filePath);
        this.analyzeFile(filePath);
      }, this.DEBOUNCE_MS),
    );
  }

  private async analyzeFile(filePath: string) {
    try {
      const newContent = fs.readFileSync(filePath, 'utf-8');
      const oldSnapshot = this.fileSnapshots.get(filePath);

      // Compute simple diff
      let diffText = '';
      if (oldSnapshot) {
        const oldLines = oldSnapshot.content.split('\n');
        const newLines = newContent.split('\n');
        const changes: string[] = [];

        for (let i = 0; i < Math.max(oldLines.length, newLines.length); i++) {
          if (oldLines[i] !== newLines[i]) {
            if (oldLines[i]) changes.push(`- ${oldLines[i]}`);
            if (newLines[i]) changes.push(`+ ${newLines[i]}`);
          }
        }
        diffText = changes.slice(0, 50).join('\n'); // Limit diff size
      }

      // Update snapshot
      this.fileSnapshots.set(filePath, { content: newContent, timestamp: Date.now() });

      // Only analyze if there's a meaningful diff or it's a new file
      if (!diffText && oldSnapshot) return;

      // Limit content sent to LLM
      const contentToAnalyze = newContent.length > 3000
        ? newContent.substring(0, 3000) + '\n... (truncated)'
        : newContent;

      const prompt = `Analyze this code file for issues. File: ${path.basename(filePath)}
${diffText ? `\nRecent changes:\n${diffText}\n` : ''}
Full content:
\`\`\`
${contentToAnalyze}
\`\`\`

Respond ONLY with a JSON array of issues found (or empty array if none). Each issue:
{"line": <number>, "severity": "info"|"warning"|"error", "message": "<description>", "suggestion": "<fix>"}

Common things to check: syntax errors, type mismatches, unused variables, missing error handling, security issues, performance problems. Be concise.`;

      const response = await fetch(`${this.ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          messages: [
            { role: 'system', content: 'You are a code reviewer. Output ONLY valid JSON arrays. No markdown, no explanation.' },
            { role: 'user', content: prompt },
          ],
        }),
      });

      if (!response.ok) return;

      const data: any = await response.json();
      const rawReply = data.message?.content || '[]';

      let issues: CodeIssue[] = [];
      try {
        // Try to extract JSON array from response
        const jsonMatch = rawReply.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          issues = JSON.parse(jsonMatch[0]);
        }
      } catch {
        this.logger.warn(`Failed to parse LLM code analysis response for ${filePath}`);
        return;
      }

      if (issues.length > 0) {
        const analysis = {
          id: `analysis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          filePath,
          issues,
          suggestedFix: issues.some(i => i.suggestion) ? issues.map(i => i.suggestion).filter(Boolean).join('\n') : undefined,
          diff: diffText || undefined,
        };

        this.logger.log(`Found ${issues.length} issues in ${filePath}`);

        if (this.onAnalysisCallback) {
          this.onAnalysisCallback(analysis);
        }
      }
    } catch (err: any) {
      this.logger.error(`Failed to analyze ${filePath}: ${err.message}`);
    }
  }
}
