import { Check, X, Terminal } from 'lucide-react';
import type { PendingCommand } from '@/stores/agent-store';

interface Props {
  command: PendingCommand;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export function CommandCard({ command, onApprove, onReject }: Props) {
  return (
    <div className="rounded-[14px] p-3.5 space-y-3"
      style={{ background: 'rgba(240,180,41,0.03)', border: '1px solid rgba(240,180,41,0.08)' }}>
      <div className="flex items-center gap-2.5">
        <div className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'rgba(240,180,41,0.08)' }}>
          <Terminal className="h-3.5 w-3.5" style={{ color: 'var(--amber)' }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium truncate" style={{ color: 'var(--text-primary)', opacity: 0.8 }}>
            {command.description || 'Command Approval'}
          </p>
          <p className="text-[9px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{command.type}</p>
        </div>
      </div>

      <div className="rounded-[10px] px-3 py-2.5" style={{ background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-subtle)' }}>
        <code className="text-[10px] font-mono break-all" style={{ color: 'rgba(240,180,41,0.7)' }}>
          {command.command}
        </code>
      </div>

      <div className="flex gap-2">
        <button onClick={() => onApprove(command.commandId)}
          className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-[7px] text-[10px] font-semibold
          tracking-wide transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg, rgba(61,214,140,0.12), rgba(61,214,140,0.06))',
            border: '1px solid rgba(61,214,140,0.12)',
            color: 'var(--green)',
          }}>
          <Check className="h-3 w-3" /> Approve
        </button>
        <button onClick={() => onReject(command.commandId)}
          className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-[7px] text-[10px] font-semibold
          tracking-wide transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
          style={{
            background: 'rgba(255,255,255,0.015)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-tertiary)',
          }}>
          <X className="h-3 w-3" /> Reject
        </button>
      </div>
    </div>
  );
}
