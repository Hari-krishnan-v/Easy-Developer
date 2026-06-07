'use client';

import { useState } from 'react';
import {
  useActivityStats,
  useActivityEvents,
  useActivitySessions,
  type ActivityEvent,
} from '@/hooks/use-activity';
import {
  Activity,
  MousePointerClick,
  Navigation,
  Gauge,
  Monitor,
  AlertTriangle,
  Tag,
  Clock,
  Users,
  BarChart3,
  Zap,
  Eye,
  Radio,
  Globe,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

type Tab = 'overview' | 'events' | 'sessions' | 'live';

const categoryConfig: Record<string, { icon: typeof Activity; color: string; bg: string }> = {
  interaction: { icon: MousePointerClick, color: 'text-blue-500', bg: 'bg-blue-500/10' },
  navigation: { icon: Navigation, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
  performance: { icon: Gauge, color: 'text-violet-500', bg: 'bg-violet-500/10' },
  system: { icon: Monitor, color: 'text-amber-500', bg: 'bg-amber-500/10' },
  error: { icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-500/10' },
  custom: { icon: Tag, color: 'text-pink-500', bg: 'bg-pink-500/10' },
};

export default function ActivityPage() {
  const [tab, setTab] = useState<Tab>('overview');

  const tabs: { key: Tab; label: string; icon: typeof Activity }[] = [
    { key: 'overview', label: 'Overview', icon: BarChart3 },
    { key: 'events', label: 'Events', icon: Zap },
    { key: 'sessions', label: 'Sessions', icon: Users },
    { key: 'live', label: 'Live Feed', icon: Radio },
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Activity className="h-6 w-6 text-primary" />
          Activity Tracker
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor system and user activities across all services in real-time
        </p>
      </div>

      <div className="flex gap-1 border-b border-border/50">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.key === 'live' && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && <OverviewTab />}
      {tab === 'events' && <EventsTab />}
      {tab === 'sessions' && <SessionsTab />}
      {tab === 'live' && <LiveTab />}
    </div>
  );
}

/* ─── Overview Tab ────────────────────────────────────────── */

function OverviewTab() {
  const { data: stats, isLoading } = useActivityStats();

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl border border-border/50 bg-card skeleton" />
        ))}
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-xl border border-dashed border-border/50 bg-card/50 py-16 text-center">
        <Activity className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
        <p className="text-sm text-muted-foreground">
          Could not connect to Activity Tracker service.
        </p>
        <p className="text-xs text-muted-foreground/60 mt-1">
          Make sure the Pulse Track server is running on port 3001.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Events"
          value={stats.totalEvents.toLocaleString()}
          icon={Zap}
          color="text-primary"
          bg="bg-primary/10"
        />
        <StatCard
          label="Active Sessions"
          value={stats.uniqueSessions.toLocaleString()}
          icon={Users}
          color="text-emerald-500"
          bg="bg-emerald-500/10"
        />
        <StatCard
          label="Categories"
          value={stats.eventsByCategory.length.toString()}
          icon={Tag}
          color="text-violet-500"
          bg="bg-violet-500/10"
        />
        <StatCard
          label="Event Types"
          value={stats.topEventTypes.length.toString()}
          icon={BarChart3}
          color="text-amber-500"
          bg="bg-amber-500/10"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Events by category */}
        <div className="rounded-xl border border-border/50 bg-card p-5">
          <h3 className="font-semibold mb-4">Events by Category</h3>
          <div className="space-y-3">
            {stats.eventsByCategory.map((cat) => {
              const config = categoryConfig[cat.category] || categoryConfig.custom;
              const Icon = config.icon;
              const pct = stats.totalEvents > 0 ? (cat.count / stats.totalEvents) * 100 : 0;
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`rounded-md p-1 ${config.bg}`}>
                        <Icon className={`h-3.5 w-3.5 ${config.color}`} />
                      </div>
                      <span className="text-sm font-medium capitalize">{cat.category}</span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {cat.count.toLocaleString()} <span className="text-xs">({pct.toFixed(1)}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${config.bg.replace('/10', '/40')} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top event types */}
        <div className="rounded-xl border border-border/50 bg-card p-5">
          <h3 className="font-semibold mb-4">Top Event Types</h3>
          <div className="space-y-2">
            {stats.topEventTypes.slice(0, 10).map((et, i) => (
              <div
                key={et.type}
                className="flex items-center justify-between rounded-lg px-3 py-2 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-[10px] font-bold text-muted-foreground">
                    {i + 1}
                  </span>
                  <span className="text-sm font-medium font-mono">{et.type}</span>
                </div>
                <span className="text-sm text-muted-foreground font-mono">
                  {et.count.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Events Tab ──────────────────────────────────────────── */

function EventsTab() {
  const [category, setCategory] = useState<string>('');
  const { data: events, isLoading } = useActivityEvents({ category: category || undefined, limit: 100 });
  const [expanded, setExpanded] = useState<string | null>(null);

  const categories = ['', 'interaction', 'navigation', 'performance', 'system', 'error', 'custom'];

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Category:</span>
        {categories.map((c) => (
          <button
            key={c || 'all'}
            onClick={() => setCategory(c)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
              category === c
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-accent'
            }`}
          >
            {c || 'All'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 rounded-xl border border-border/50 bg-card skeleton" />
          ))}
        </div>
      ) : !events?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Zap className="h-8 w-8 mx-auto mb-2 opacity-30" />
          No events found
        </div>
      ) : (
        <div className="space-y-1.5">
          {events.map((evt) => (
            <EventRow
              key={evt.id}
              event={evt}
              expanded={expanded === evt.id}
              onToggle={() => setExpanded(expanded === evt.id ? null : evt.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function EventRow({
  event,
  expanded,
  onToggle,
}: {
  event: ActivityEvent;
  expanded: boolean;
  onToggle: () => void;
}) {
  const config = categoryConfig[event.category] || categoryConfig.custom;
  const Icon = config.icon;
  const time = new Date(event.timestamp);

  return (
    <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-3 text-left hover:bg-accent/30 transition-colors"
      >
        <div className={`rounded-md p-1.5 ${config.bg}`}>
          <Icon className={`h-3.5 w-3.5 ${config.color}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium font-mono">{event.type}</span>
            <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-medium capitalize ${config.bg} ${config.color}`}>
              {event.category}
            </span>
          </div>
        </div>
        <span className="text-[11px] text-muted-foreground font-mono shrink-0">
          {time.toLocaleTimeString()}
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
      </button>
      {expanded && (
        <div className="border-t border-border/30 p-3 bg-muted/20 animate-fade-in">
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div>
              <span className="font-medium text-muted-foreground">Session:</span>
              <span className="ml-1 font-mono">{event.sessionId.substring(0, 12)}...</span>
            </div>
            {event.userId && (
              <div>
                <span className="font-medium text-muted-foreground">User:</span>
                <span className="ml-1 font-mono">{event.userId}</span>
              </div>
            )}
            <div className="sm:col-span-2">
              <span className="font-medium text-muted-foreground">Data:</span>
              <pre className="mt-1 rounded-lg bg-background p-2 text-[11px] font-mono overflow-x-auto max-h-40">
                {JSON.stringify(event.data, null, 2)}
              </pre>
            </div>
            {Object.keys(event.meta || {}).length > 0 && (
              <div className="sm:col-span-2">
                <span className="font-medium text-muted-foreground">Meta:</span>
                <pre className="mt-1 rounded-lg bg-background p-2 text-[11px] font-mono overflow-x-auto max-h-32">
                  {JSON.stringify(event.meta, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Sessions Tab ────────────────────────────────────────── */

function SessionsTab() {
  const { data: sessions, isLoading } = useActivitySessions(30);

  return (
    <div className="space-y-3">
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl border border-border/50 bg-card skeleton" />
          ))}
        </div>
      ) : !sessions?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />
          No sessions found
        </div>
      ) : (
        sessions.map((session) => {
          const started = new Date(session.startedAt);
          const duration = session.endedAt
            ? Math.round((new Date(session.endedAt).getTime() - started.getTime()) / 1000)
            : null;

          return (
            <div
              key={session.id}
              className="rounded-xl border border-border/50 bg-card p-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg p-2 bg-emerald-500/10">
                    <Globe className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-mono font-medium">
                      {session.id.substring(0, 16)}...
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {started.toLocaleString()}
                      </span>
                      {duration !== null && (
                        <span>
                          Duration: {duration < 60 ? `${duration}s` : `${Math.round(duration / 60)}m`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    session.endedAt
                      ? 'bg-muted text-muted-foreground'
                      : 'bg-green-500/10 text-green-500'
                  }`}
                >
                  {session.endedAt ? 'ended' : 'active'}
                </span>
              </div>
              {session.userAgent && (
                <p className="mt-2 text-[11px] text-muted-foreground/60 font-mono truncate">
                  {session.userAgent}
                </p>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

/* ─── Live Feed Tab ───────────────────────────────────────── */

function LiveTab() {
  const { data: events } = useActivityEvents({ limit: 30 });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
        Auto-refreshing every 5 seconds
      </div>

      {!events?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Radio className="h-8 w-8 mx-auto mb-2 opacity-30" />
          Waiting for events...
        </div>
      ) : (
        <div className="space-y-1">
          {events.map((evt) => {
            const config = categoryConfig[evt.category] || categoryConfig.custom;
            const Icon = config.icon;
            const time = new Date(evt.timestamp);
            return (
              <div
                key={evt.id}
                className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-accent/30 transition-colors animate-fade-in"
              >
                <div className={`rounded-md p-1 ${config.bg}`}>
                  <Icon className={`h-3 w-3 ${config.color}`} />
                </div>
                <span className="text-xs font-mono font-medium flex-1 truncate">{evt.type}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[9px] capitalize ${config.bg} ${config.color}`}>
                  {evt.category}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─── Shared Components ───────────────────────────────────── */

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  bg,
}: {
  label: string;
  value: string;
  icon: typeof Activity;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-5">
      <div className="flex items-center gap-3">
        <div className={`rounded-lg p-2.5 ${bg}`}>
          <Icon className={`h-5 w-5 ${color}`} />
        </div>
        <div>
          <p className="text-2xl font-bold tracking-tight">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}
