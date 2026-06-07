import { X, Bell, AlertTriangle, Lightbulb, Coffee, Clock } from 'lucide-react';

interface Props {
  alert: { id: string; type: string; title: string; message: string; priority: string };
  onDismiss: (id: string) => void;
}

const configs: Record<string, { icon: any; color: string }> = {
  code_error: { icon: AlertTriangle, color: 'var(--red)' },
  briefing:   { icon: Coffee, color: 'var(--amber)' },
  suggestion: { icon: Lightbulb, color: 'var(--accent)' },
  greeting:   { icon: Bell, color: 'var(--green)' },
  reminder:   { icon: Clock, color: 'var(--violet)' },
};

export function ProactiveAlertCard({ alert, onDismiss }: Props) {
  const cfg = configs[alert.type] || { icon: Bell, color: 'var(--accent)' };
  const Icon = cfg.icon;

  return (
    <div className="rounded-[14px] p-3.5 space-y-2"
      style={{ background: `color-mix(in srgb, ${cfg.color} 4%, transparent)`, border: `1px solid color-mix(in srgb, ${cfg.color} 10%, transparent)` }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)` }}>
            <Icon className="h-3.5 w-3.5" style={{ color: cfg.color, opacity: 0.8 }} />
          </div>
          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-primary)', opacity: 0.8 }}>
            {alert.title}
          </span>
        </div>
        <button onClick={() => onDismiss(alert.id)}
          className="p-1 rounded-lg transition-all duration-200"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-secondary)'; }}
          onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; }}>
          <X className="h-3 w-3" />
        </button>
      </div>
      <p className="text-[11px] leading-[1.6] pl-[38px]" style={{ color: 'var(--text-secondary)' }}>
        {alert.message}
      </p>
    </div>
  );
}
