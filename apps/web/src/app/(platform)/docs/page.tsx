'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import Link from 'next/link';
import { useSources, useCreateSource, useCrawlSource, useDeleteSource } from '@/hooks/use-docs';
import { FileText, Plus, Globe, Trash2, Play, X, Loader2, ExternalLink } from 'lucide-react';

export default function DocsPage() {
  const { data: sources, isLoading } = useSources();
  const createSource = useCreateSource();
  const crawlSource = useCrawlSource();
  const deleteSource = useDeleteSource();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createSource.mutateAsync({ name, url, type: 'url' });
    setShowForm(false);
    setName('');
    setUrl('');
  };

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    completed: { color: 'text-emerald-400', bg: 'bg-emerald-500/10', label: 'Completed' },
    crawling: { color: 'text-amber-400', bg: 'bg-amber-500/10', label: 'Crawling' },
    failed: { color: 'text-red-400', bg: 'bg-red-500/10', label: 'Failed' },
    pending: { color: 'text-muted-foreground', bg: 'bg-muted', label: 'Pending' },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FileText className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Documentation Sources</h1>
          </div>
          <p className="text-sm text-muted-foreground">Crawl documentation sites to extract content, SEO data, and keywords.</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/90 hover:shadow-primary/30 transition-all active:scale-[0.98]"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Cancel' : 'Add Source'}
        </button>
      </div>

      {/* Add source form */}
      {showForm && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-primary/20 bg-card p-6 space-y-4 animate-fade-in-down">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-border/50 bg-background px-4 py-2.5 text-sm outline-none transition-all focus:border-primary/50 focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground/30"
                placeholder="React Documentation"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">URL</label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full rounded-lg border border-border/50 bg-background px-4 py-2.5 text-sm outline-none transition-all focus:border-primary/50 focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground/30"
                placeholder="https://react.dev/reference"
                required
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={createSource.isPending}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {createSource.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {createSource.isPending ? 'Adding...' : 'Add Source'}
          </button>
        </form>
      )}

      {/* Sources list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-24 w-full" />
          ))}
        </div>
      ) : sources?.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border/50 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10">
            <Globe className="h-7 w-7 text-emerald-400" />
          </div>
          <div>
            <p className="font-medium">No documentation sources</p>
            <p className="mt-1 text-sm text-muted-foreground">Add a URL to start crawling.</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Source
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sources?.map((source: any) => {
            const status = statusConfig[source.status] || statusConfig.pending;
            return (
              <div
                key={source.id}
                className="group rounded-xl border border-border/50 bg-card transition-all duration-200 hover:border-border hover:shadow-md hover:shadow-primary/5"
              >
                <div className="flex items-center p-5">
                  <Link href={`/docs/${source.id}`} className="flex flex-1 items-center gap-4 min-w-0">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${status.bg} ${status.color}`}>
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate group-hover:text-primary transition-colors">{source.name}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground truncate">
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        {source.url}
                      </div>
                      <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{source.pageCount} pages</span>
                        <span className="h-1 w-1 rounded-full bg-border" />
                        <span>{source.chunkCount} chunks</span>
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 ml-4 shrink-0">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.bg} ${status.color}`}>
                      {status.label}
                    </span>
                    {source.status === 'pending' && (
                      <button
                        onClick={() => crawlSource.mutate(source.id)}
                        disabled={crawlSource.isPending}
                        className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
                      >
                        <Play className="h-3 w-3" />
                        Crawl
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm('Delete this source?')) deleteSource.mutate(source.id);
                      }}
                      className="rounded-lg p-1.5 text-muted-foreground/0 group-hover:text-muted-foreground hover:!bg-destructive/10 hover:!text-destructive transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
