'use client';

import { Check, X, Terminal } from 'lucide-react';
import type { PendingCommand } from '@/stores/agent-store';

interface CommandCardProps {
  command: PendingCommand;
  onApprove: (commandId: string) => void;
  onReject: (commandId: string) => void;
}

export function CommandCard({ command, onApprove, onReject }: CommandCardProps) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
      <div className="flex items-center gap-2">
        <Terminal className="h-4 w-4 text-amber-500" />
        <span className="text-xs font-medium text-amber-500 uppercase">{command.type}</span>
      </div>
      <p className="text-sm">{command.description}</p>
      <code className="block text-xs bg-muted/50 rounded px-2 py-1 font-mono truncate">
        {command.command}
      </code>
      <div className="flex gap-2">
        <button
          onClick={() => onApprove(command.commandId)}
          className="flex-1 flex items-center justify-center gap-1 rounded-md bg-green-600 hover:bg-green-700 text-white text-xs py-1.5 transition-colors"
        >
          <Check className="h-3 w-3" /> Approve
        </button>
        <button
          onClick={() => onReject(command.commandId)}
          className="flex-1 flex items-center justify-center gap-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs py-1.5 transition-colors"
        >
          <X className="h-3 w-3" /> Reject
        </button>
      </div>
    </div>
  );
}
