import { useState } from 'react';
import { Check, X, ChevronDown, ChevronUp, FileCode, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import type { CodeAnalysis } from '@/stores/agent-store';

interface Props {
  analysis: CodeAnalysis;
  onApplyFix: (id: string) => void;
  onDismiss: (id: string) => void;
}

const sev = {
  info:    { icon: Info, color: 'var(--accent)' },
  warning: { icon: AlertTriangle, color: 'var(--amber)' },
  error:   { icon: AlertCircle, color: 'var(--red)' },
};

export function CodeFixCard({ analysis, onApplyFix, onDismiss }: Props) {
  const [open, setOpen] = useState(false);

  const worst = analysis.issues.reduce((w, i) => {
    const o = { info: 0, warning: 1, error: 2 };
    return o[i.severity] > o[w] ? i.severity : w;
  }, 'info' as keyof typeof sev);

  const cfg = sev[worst];
  const Icon = cfg.icon;

  return (
    <div className="rounded-[14px] p-3.5 space-y-2.5"
      style={{ background: `color-mix(in srgb, ${cfg.color} 3%, transparent)`, border: `1px solid color-mix(in srgb, ${cfg.color} 8%, transparent)` }}>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)` }}>
            <Icon className="h-3.5 w-3.5" style={{ color: cfg.color, opacity: 0.8 }} />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <FileCode className="h-3 w-3 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <span className="text-[10px] font-mono truncate" style={{ color: 'var(--text-secondary)' }}>
              {analysis.filePath.split('/').pop()}
            </span>
          </div>
          <span className="text-[8px] font-bold px-1.5 py-[2px] rounded-full shrink-0"
            style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`, color: cfg.color }}>
            {analysis.issues.length}
          </span>
        </div>
        <button onClick={() => setOpen(!open)}
          className="p-1 rounded-lg transition-all duration-200"
          style={{ color: 'var(--text-muted)' }}>
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="space-y-1.5 pl-[38px]">
        {analysis.issues.slice(0, open ? undefined : 2).map((issue, i) => {
          const IC = sev[issue.severity].icon;
          return (
            <div key={i} className="flex items-start gap-2 text-[10px]">
              <IC className="h-3 w-3 mt-[2px] shrink-0" style={{ color: sev[issue.severity].color, opacity: 0.7 }} />
              <span style={{ color: 'var(--text-secondary)' }}>
                <span className="font-mono text-[9px]" style={{ color: 'var(--text-muted)' }}>L{issue.line}</span>{' '}
                {issue.message}
              </span>
            </div>
          );
        })}
        {!open && analysis.issues.length > 2 && (
          <span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>+{analysis.issues.length - 2} more</span>
        )}
      </div>

      {open && analysis.diff && (
        <div className="rounded-[10px] p-2.5 overflow-x-auto mt-1"
          style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-subtle)' }}>
          <pre className="text-[9px] font-mono leading-[1.6]">
            {analysis.diff.split('\n').map((line, i) => (
              <div key={i} className="px-1 rounded-sm" style={{
                color: line.startsWith('+') ? 'var(--green)' : line.startsWith('-') ? 'var(--red)' : 'var(--text-muted)',
                background: line.startsWith('+') ? 'rgba(61,214,140,0.05)' : line.startsWith('-') ? 'rgba(240,101,101,0.05)' : 'transparent',
              }}>{line}</div>
            ))}
          </pre>
        </div>
      )}

      {analysis.suggestedFix && (
        <div className="flex gap-2 pt-0.5 pl-[38px]">
          <button onClick={() => onApplyFix(analysis.id)}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-[7px] text-[10px]
            font-semibold tracking-wide transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
            style={{ background: 'linear-gradient(135deg, rgba(61,214,140,0.12), rgba(61,214,140,0.06))', border: '1px solid rgba(61,214,140,0.12)', color: 'var(--green)' }}>
            <Check className="h-3 w-3" /> Apply
          </button>
          <button onClick={() => onDismiss(analysis.id)}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-[7px] text-[10px]
            font-semibold tracking-wide transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
            style={{ background: 'rgba(255,255,255,0.015)', border: '1px solid var(--border-subtle)', color: 'var(--text-tertiary)' }}>
            <X className="h-3 w-3" /> Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
