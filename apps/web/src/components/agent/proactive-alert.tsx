'use client';

import { X, Bell, AlertTriangle, Lightbulb, Coffee, Clock } from 'lucide-react';

interface ProactiveAlertProps {
  alert: {
    id: string;
    type: string;
    title: string;
    message: string;
    priority: string;
  };
  onDismiss: (id: string) => void;
}

const alertIcons: Record<string, any> = {
  code_error: AlertTriangle,
  briefing: Coffee,
  suggestion: Lightbulb,
  greeting: Bell,
  reminder: Clock,
};

const priorityColors: Record<string, string> = {
  low: 'border-muted-foreground/20',
  normal: 'border-blue-500/30',
  high: 'border-amber-500/30',
  urgent: 'border-red-500/30',
};

export function ProactiveAlertCard({ alert, onDismiss }: ProactiveAlertProps) {
  const Icon = alertIcons[alert.type] || Bell;
  const borderColor = priorityColors[alert.priority] || priorityColors.normal;

  return (
    <div className={`rounded-lg border ${borderColor} bg-card/50 p-3 space-y-1`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-medium">{alert.title}</span>
        </div>
        <button
          onClick={() => onDismiss(alert.id)}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">{alert.message}</p>
    </div>
  );
}
