'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useRepo, useRepoSmells, useRepoMetrics } from '@/hooks/use-repos';
import { useState } from 'react';
import {
  ArrowLeft,
  FolderGit2,
  Bug,
  BarChart3,
  FileCode2,
  AlertTriangle,
  AlertCircle,
  Info,
} from 'lucide-react';

type Tab = 'overview' | 'smells' | 'metrics';

const severityConfig: Record<string, { icon: typeof AlertTriangle; color: string }> = {
  critical: { icon: AlertCircle, color: 'text-red-500 bg-red-500/10' },
  high: { icon: AlertTriangle, color: 'text-orange-500 bg-orange-500/10' },
  medium: { icon: AlertTriangle, color: 'text-yellow-500 bg-yellow-500/10' },
  low: { icon: Info, color: 'text-blue-500 bg-blue-500/10' },
};

export default function RepoDetailPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const { data: repo, isLoading } = useRepo(repoId);
  const { data: smells } = useRepoSmells(repoId);
  const { data: metrics } = useRepoMetrics(repoId);
  const [tab, setTab] = useState<Tab>('overview');

  if (isLoading) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="h-8 w-48 skeleton rounded-lg" />
        <div className="h-64 skeleton rounded-xl" />
      </div>
    );
  }

  if (!repo) {
    return (
      <div className="text-center py-16 text-muted-foreground">Repository not found</div>
    );
  }

  const tabs: { key: Tab; label: string; icon: typeof Bug }[] = [
    { key: 'overview', label: 'Overview', icon: FolderGit2 },
    { key: 'smells', label: `Code Smells (${smells?.length || 0})`, icon: Bug },
    { key: 'metrics', label: `Metrics (${metrics?.length || 0})`, icon: BarChart3 },
  ];

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center gap-3">
        <Link
          href="/repos"
          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">{repo.name}</h1>
          <p className="text-sm text-muted-foreground">
            {repo.language || 'Unknown'} &middot; {repo._count?.files || repo.totalFiles || 0} files
            &middot; Status: {repo.status}
          </p>
        </div>
      </div>

      {/* Tabs */}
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
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Total Files" value={repo._count?.files || repo.totalFiles || 0} icon={FileCode2} color="blue" />
          <StatCard label="Code Smells" value={smells?.length || repo._count?.codeSmells || 0} icon={Bug} color="yellow" />
          <StatCard label="Metrics" value={metrics?.length || 0} icon={BarChart3} color="green" />
        </div>
      )}

      {tab === 'smells' && (
        <div className="space-y-3">
          {!smells?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bug className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No code smells detected
            </div>
          ) : (
            smells.map((smell) => {
              const config = severityConfig[smell.severity] || severityConfig.low;
              const Icon = config.icon;
              return (
                <div
                  key={smell.id}
                  className="rounded-xl border border-border/50 bg-card p-4 flex items-start gap-4"
                >
                  <div className={`rounded-lg p-2 ${config.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{smell.type}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${config.color}`}>
                        {smell.severity}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{smell.message}</p>
                    <p className="text-xs text-muted-foreground/70 mt-1 font-mono">
                      {smell.file}{smell.line ? `:${smell.line}` : ''}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'metrics' && (
        <div className="space-y-3">
          {!metrics?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No metrics available
            </div>
          ) : (
            <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/30">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Metric</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Value</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">File</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((m) => (
                    <tr key={m.id} className="border-b border-border/30 last:border-0">
                      <td className="px-4 py-3 font-medium">{m.name}</td>
                      <td className="px-4 py-3 font-mono text-primary">{m.value}</td>
                      <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{m.file || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: typeof Bug; color: string }) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-500/10 text-blue-500',
    yellow: 'bg-yellow-500/10 text-yellow-500',
    green: 'bg-green-500/10 text-green-500',
  };
  return (
    <div className="rounded-xl border border-border/50 bg-card p-5">
      <div className="flex items-center gap-3">
        <div className={`rounded-lg p-2 ${colors[color]}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}
