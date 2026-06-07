'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRepos } from '@/hooks/use-repos';
import { useCreateScan, useScan, useScanFindings } from '@/hooks/use-security';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Info,
  Loader2,
  FileCode2,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';

const severityConfig: Record<string, { icon: typeof AlertTriangle; color: string; bg: string }> = {
  critical: { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10' },
  high: { icon: AlertTriangle, color: 'text-orange-500', bg: 'bg-orange-500/10' },
  medium: { icon: AlertTriangle, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
  low: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-500/10' },
};

export default function SecurityPage() {
  const { data: repos, isLoading: loadingRepos } = useRepos();
  const createScan = useCreateScan();
  const [selectedRepo, setSelectedRepo] = useState('');
  const [activeScanId, setActiveScanId] = useState<string | null>(null);

  const { data: scan } = useScan(activeScanId || '');
  const { data: findings } = useScanFindings(activeScanId || '');

  const handleScan = async () => {
    if (!selectedRepo) {
      toast.error('Select a repository first');
      return;
    }
    try {
      const result = await createScan.mutateAsync(selectedRepo);
      setActiveScanId(result.id);
      toast.success('Security scan started');
    } catch {
      toast.error('Failed to start scan');
    }
  };

  const severityCounts = findings?.reduce((acc, f) => {
    acc[f.severity] = (acc[f.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold">Security Scanner</h1>
        <p className="text-sm text-muted-foreground mt-1">
          OWASP-based security scanning for your repositories
        </p>
      </div>

      {/* Scan form */}
      <div className="rounded-xl border border-border/50 bg-card p-6 space-y-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          New Security Scan
        </h3>
        <div className="flex gap-3">
          <select
            value={selectedRepo}
            onChange={(e) => setSelectedRepo(e.target.value)}
            className="flex-1 rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="">Select a repository...</option>
            {repos?.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <button
            onClick={handleScan}
            disabled={createScan.isPending || !selectedRepo}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {createScan.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            Run Scan
          </button>
        </div>
        {loadingRepos && <p className="text-xs text-muted-foreground">Loading repositories...</p>}
        {repos?.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No repositories found.{' '}
            <Link href="/repos" className="text-primary hover:underline">Upload one first</Link>
          </p>
        )}
      </div>

      {/* Scan results */}
      {activeScanId && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Scan Results</h3>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              scan?.status === 'completed'
                ? 'bg-green-500/10 text-green-500'
                : scan?.status === 'running'
                ? 'bg-yellow-500/10 text-yellow-500'
                : 'bg-muted text-muted-foreground'
            }`}>
              {scan?.status === 'completed' ? <ShieldCheck className="h-3.5 w-3.5" /> : <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {scan?.status || 'pending'}
            </span>
          </div>

          {/* Severity summary */}
          {findings && findings.length > 0 && (
            <div className="grid grid-cols-4 gap-3">
              {(['critical', 'high', 'medium', 'low'] as const).map((sev) => {
                const config = severityConfig[sev];
                const Icon = config.icon;
                return (
                  <div key={sev} className={`rounded-xl border border-border/50 bg-card p-4 ${config.bg}`}>
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${config.color}`} />
                      <span className={`text-lg font-bold ${config.color}`}>{severityCounts[sev] || 0}</span>
                    </div>
                    <p className="text-xs text-muted-foreground capitalize mt-1">{sev}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Findings list */}
          {findings && findings.length > 0 ? (
            <div className="space-y-3">
              {findings.map((f) => {
                const config = severityConfig[f.severity] || severityConfig.low;
                const Icon = config.icon;
                return (
                  <div key={f.id} className="rounded-xl border border-border/50 bg-card p-4">
                    <div className="flex items-start gap-3">
                      <div className={`rounded-lg p-2 ${config.bg}`}>
                        <Icon className={`h-4 w-4 ${config.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-medium text-sm">{f.title}</h4>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${config.bg} ${config.color}`}>
                            {f.severity}
                          </span>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                            {f.category}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{f.description}</p>
                        <p className="text-xs text-muted-foreground/70 mt-1.5 font-mono flex items-center gap-1">
                          <FileCode2 className="h-3 w-3" />
                          {f.file}{f.line ? `:${f.line}` : ''}
                        </p>
                        {f.recommendation && (
                          <p className="text-xs text-green-500/80 mt-2 flex items-center gap-1">
                            <ArrowRight className="h-3 w-3" />
                            {f.recommendation}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : findings && findings.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ShieldCheck className="h-8 w-8 mx-auto mb-2 text-green-500/50" />
              <p>No security issues found!</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
