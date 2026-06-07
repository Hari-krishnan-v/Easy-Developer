'use client';

import { useState } from 'react';
import { Check, X, ChevronDown, ChevronUp, FileCode, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import type { CodeAnalysis } from '@/stores/agent-store';

interface CodeFixCardProps {
  analysis: CodeAnalysis;
  onApplyFix: (id: string) => void;
  onDismiss: (id: string) => void;
}

const severityConfig = {
  info: { icon: Info, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30' },
  warning: { icon: AlertTriangle, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
  error: { icon: AlertCircle, color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30' },
};

export function CodeFixCard({ analysis, onApplyFix, onDismiss }: CodeFixCardProps) {
  const [expanded, setExpanded] = useState(false);

  const worstSeverity = analysis.issues.reduce((worst, issue) => {
    const order = { info: 0, warning: 1, error: 2 };
    return order[issue.severity] > order[worst] ? issue.severity : worst;
  }, 'info' as 'info' | 'warning' | 'error');

  const config = severityConfig[worstSeverity];
  const SeverityIcon = config.icon;

  return (
    <div className={`rounded-lg border ${config.border} ${config.bg} p-3 space-y-2`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <SeverityIcon className={`h-4 w-4 shrink-0 ${config.color}`} />
          <div className="flex items-center gap-1.5 min-w-0">
            <FileCode className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-xs font-mono truncate">{analysis.filePath.split('/').pop()}</span>
          </div>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${config.bg} ${config.color} font-medium`}>
            {analysis.issues.length} issue{analysis.issues.length !== 1 ? 's' : ''}
          </span>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Issues summary */}
      <div className="space-y-1">
        {analysis.issues.slice(0, expanded ? undefined : 2).map((issue, i) => {
          const IssueIcon = severityConfig[issue.severity].icon;
          return (
            <div key={i} className="flex items-start gap-1.5 text-xs">
              <IssueIcon className={`h-3 w-3 mt-0.5 shrink-0 ${severityConfig[issue.severity].color}`} />
              <span className="text-muted-foreground">
                <span className="font-mono text-[10px]">L{issue.line}</span> {issue.message}
              </span>
            </div>
          );
        })}
        {!expanded && analysis.issues.length > 2 && (
          <span className="text-[10px] text-muted-foreground">
            +{analysis.issues.length - 2} more...
          </span>
        )}
      </div>

      {/* Expanded: diff view */}
      {expanded && analysis.diff && (
        <div className="mt-2 rounded-md bg-background/50 p-2 overflow-x-auto">
          <pre className="text-[10px] font-mono leading-relaxed">
            {analysis.diff.split('\n').map((line, i) => (
              <div
                key={i}
                className={
                  line.startsWith('+')
                    ? 'text-green-400 bg-green-500/5'
                    : line.startsWith('-')
                      ? 'text-red-400 bg-red-500/5'
                      : 'text-muted-foreground'
                }
              >
                {line}
              </div>
            ))}
          </pre>
        </div>
      )}

      {/* Actions */}
      {analysis.suggestedFix && (
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => onApplyFix(analysis.id)}
            className="flex-1 flex items-center justify-center gap-1 rounded-md bg-green-600 hover:bg-green-700 text-white text-xs py-1.5 transition-colors"
          >
            <Check className="h-3 w-3" /> Apply Fix
          </button>
          <button
            onClick={() => onDismiss(analysis.id)}
            className="flex-1 flex items-center justify-center gap-1 rounded-md bg-muted hover:bg-muted/80 text-xs py-1.5 transition-colors"
          >
            <X className="h-3 w-3" /> Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
