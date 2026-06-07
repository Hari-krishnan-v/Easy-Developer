'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import {
  useSource,
  useSourceSummary,
  useSourcePages,
  useSourcePage,
  useSourceChunks,
  useDeleteSource,
  useDownloadReport,
} from '@/hooks/use-docs';
import { useCrawlStream, CrawlEvent } from '@/hooks/use-crawl-stream';
import { SeoDashboard } from '@/components/docs/seo-dashboard';
import { KeywordDashboard } from '@/components/docs/keyword-dashboard';
import { ReportPreview } from '@/components/docs/report-preview';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

type Tab = 'summary' | 'pages' | 'chunks' | 'crawl' | 'seo' | 'keywords' | 'report';

export default function SourceDetailPage({ params }: { params: Promise<{ sourceId: string }> }) {
  const { sourceId } = use(params);
  const { data: source, isLoading } = useSource(sourceId);
  const deleteSource = useDeleteSource();
  const downloadReport = useDownloadReport(sourceId);
  const { events, isRunning, currentStatus, startCrawl, stop } = useCrawlStream();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>('summary');

  const handleDelete = async () => {
    if (confirm('Delete this source and all its pages/chunks?')) {
      await deleteSource.mutateAsync(sourceId);
      router.push('/docs');
    }
  };

  const handleCrawl = () => {
    setActiveTab('crawl');
    startCrawl(sourceId);
  };

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['source', sourceId] });
    queryClient.invalidateQueries({ queryKey: ['source-summary', sourceId] });
    queryClient.invalidateQueries({ queryKey: ['source-pages', sourceId] });
    queryClient.invalidateQueries({ queryKey: ['source-chunks', sourceId] });
    queryClient.invalidateQueries({ queryKey: ['sources'] });
  };

  const lastEvent = events[events.length - 1];
  if ((lastEvent?.type === 'completed' || lastEvent?.type === 'error') && source?.status === 'crawling') {
    refreshAll();
  }

  if (isLoading) return <div className="text-muted-foreground">Loading source...</div>;
  if (!source) return <div className="text-muted-foreground">Source not found.</div>;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'summary', label: 'Summary' },
    { key: 'pages', label: `Pages (${source.pageCount})` },
    { key: 'chunks', label: `Chunks (${source.chunkCount})` },
    { key: 'crawl', label: isRunning ? 'Crawl (Live)' : 'Crawl' },
    { key: 'seo', label: 'SEO' },
    { key: 'keywords', label: 'Keywords' },
    ...(source.status === 'completed' ? [{ key: 'report' as Tab, label: 'Report' }] : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/docs" className="hover:underline">Documentation</Link>
        <span>/</span>
        <span>{source.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{source.name}</h1>
          <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-400 hover:underline">
            {source.url}
          </a>
        </div>
        <div className="flex items-center gap-2">
          {source.status === 'completed' && (
            <button
              onClick={() => downloadReport.mutate()}
              disabled={downloadReport.isPending}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              {downloadReport.isPending ? 'Generating PDF...' : 'Download Report'}
            </button>
          )}
          {isRunning ? (
            <button onClick={stop} className="rounded-lg bg-yellow-600 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-700">
              Stop Crawl
            </button>
          ) : (
            <button onClick={handleCrawl} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              {source.status === 'completed' ? 'Re-crawl' : 'Start Crawl'}
            </button>
          )}
          <button onClick={handleDelete} className="rounded-lg bg-red-600/10 px-4 py-2 text-sm font-medium text-red-500 hover:bg-red-600/20">
            Delete
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <StatCard label="Status" value={isRunning ? 'crawling' : source.status} color={
          isRunning ? 'text-yellow-500' : source.status === 'completed' ? 'text-green-500' : source.status === 'failed' ? 'text-red-500' : ''
        } />
        <StatCard label="Pages" value={source.pageCount} />
        <StatCard label="Chunks" value={source.chunkCount} />
        <StatCard label="Max Depth" value={source.maxDepth} />
        <StatCard label="Last Crawled" value={source.lastCrawledAt ? new Date(source.lastCrawledAt).toLocaleDateString() : 'Never'} />
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? 'text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
              {tab.key === 'crawl' && isRunning && (
                <span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-green-500" />
              )}
              {activeTab === tab.key && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      {activeTab === 'summary' && <SummaryTab sourceId={sourceId} />}
      {activeTab === 'pages' && <PagesTab sourceId={sourceId} />}
      {activeTab === 'chunks' && <ChunksTab sourceId={sourceId} />}
      {activeTab === 'crawl' && <CrawlTab events={events} isRunning={isRunning} currentStatus={currentStatus} onRefresh={refreshAll} />}
      {activeTab === 'seo' && <SeoDashboard sourceId={sourceId} />}
      {activeTab === 'keywords' && <KeywordDashboard sourceId={sourceId} />}
      {activeTab === 'report' && <ReportPreview sourceId={sourceId} />}
    </div>
  );
}

/* ─── Summary Tab ──────────────────────────────────────────────── */

function SummaryTab({ sourceId }: { sourceId: string }) {
  const { data: summary, isLoading } = useSourceSummary(sourceId);

  if (isLoading) return <div className="text-muted-foreground">Loading summary...</div>;
  if (!summary) return <div className="text-muted-foreground">No data yet. Crawl this source first.</div>;

  return (
    <div className="space-y-6">
      {/* Content stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total Pages" value={summary.stats.totalPages} />
        <StatCard label="Total Words" value={summary.stats.totalWords.toLocaleString()} />
        <StatCard label="Total Characters" value={summary.stats.totalCharacters.toLocaleString()} />
        <StatCard label="Avg Page Length" value={`${summary.stats.avgPageLength.toLocaleString()} chars`} />
      </div>

      {/* Topics / page titles */}
      {summary.topics.length > 0 && (
        <div className="rounded-lg border border-border p-4">
          <h3 className="mb-3 text-lg font-semibold">Topics Covered</h3>
          <div className="flex flex-wrap gap-2">
            {summary.topics.map((topic: string, i: number) => (
              <span key={i} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                {topic}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Table of contents */}
      {summary.tableOfContents.length > 0 && (
        <div className="rounded-lg border border-border p-4">
          <h3 className="mb-3 text-lg font-semibold">Table of Contents</h3>
          <div className="space-y-3">
            {summary.tableOfContents.map((entry: any) => (
              <div key={entry.index} className="rounded-lg border border-border/50 p-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground">{entry.index}.</span>
                      <span className="font-medium">{entry.title}</span>
                    </div>
                    <a href={entry.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 block text-xs text-blue-400 hover:underline">
                      {entry.url}
                    </a>
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                      {entry.preview}
                      {entry.contentLength > 300 && '...'}
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-xs text-muted-foreground">
                    {entry.contentLength.toLocaleString()} chars
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {summary.tableOfContents.length === 0 && (
        <div className="rounded-lg border border-border p-8 text-center text-muted-foreground">
          No pages crawled yet. Click &quot;Start Crawl&quot; to begin.
        </div>
      )}
    </div>
  );
}

/* ─── Pages Tab ────────────────────────────────────────────────── */

function PagesTab({ sourceId }: { sourceId: string }) {
  const { data: pages, isLoading } = useSourcePages(sourceId);
  const [expandedPage, setExpandedPage] = useState<string | null>(null);

  if (isLoading) return <div className="text-muted-foreground">Loading pages...</div>;
  if (!pages || pages.length === 0) return <div className="text-muted-foreground">No pages crawled yet.</div>;

  return (
    <div className="space-y-2">
      {pages.map((page: any) => (
        <PageCard
          key={page.id}
          page={page}
          sourceId={sourceId}
          isExpanded={expandedPage === page.id}
          onToggle={() => setExpandedPage(expandedPage === page.id ? null : page.id)}
        />
      ))}
    </div>
  );
}

function PageCard({ page, sourceId, isExpanded, onToggle }: { page: any; sourceId: string; isExpanded: boolean; onToggle: () => void }) {
  const { data: pageDetail } = useSourcePage(sourceId, isExpanded ? page.id : '');

  return (
    <div className="rounded-lg border border-border">
      <button onClick={onToggle} className="flex w-full items-center justify-between p-4 text-left hover:bg-muted/30">
        <div className="flex-1">
          <div className="font-medium">{page.title || 'Untitled'}</div>
          <div className="text-xs text-muted-foreground">{page.url}</div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">{page._count.chunks} chunks</span>
          <span className="text-muted-foreground">{isExpanded ? '\u25B2' : '\u25BC'}</span>
        </div>
      </button>

      {isExpanded && pageDetail && (
        <div className="border-t border-border p-4 space-y-4">
          {/* Full page content */}
          <div>
            <h4 className="mb-2 text-sm font-semibold text-muted-foreground">Page Content</h4>
            <div className="max-h-96 overflow-y-auto rounded-lg bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap">
              {pageDetail.content}
            </div>
          </div>

          {/* Chunks for this page */}
          {pageDetail.chunks.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-muted-foreground">Chunks ({pageDetail.chunks.length})</h4>
              <div className="space-y-2">
                {pageDetail.chunks.map((chunk: any) => (
                  <div key={chunk.id} className="rounded-lg border border-border/50 p-3">
                    <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>Chunk #{chunk.chunkIndex}</span>
                      <span>{chunk.tokenCount} tokens</span>
                    </div>
                    <div className="text-sm leading-relaxed whitespace-pre-wrap">{chunk.content}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Chunks Tab ───────────────────────────────────────────────── */

function ChunksTab({ sourceId }: { sourceId: string }) {
  const [offset, setOffset] = useState(0);
  const limit = 20;
  const { data, isLoading } = useSourceChunks(sourceId, limit, offset);

  if (isLoading) return <div className="text-muted-foreground">Loading chunks...</div>;
  if (!data || data.chunks?.length === 0) return <div className="text-muted-foreground">No chunks yet.</div>;

  const { chunks, total } = data;
  const totalPages = Math.ceil(total / limit);
  const currentPage = Math.floor(offset / limit) + 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} total chunks</span>
        <span>Page {currentPage} of {totalPages}</span>
      </div>

      <div className="space-y-2">
        {chunks.map((chunk: any) => (
          <div key={chunk.id} className="rounded-lg border border-border p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="rounded bg-muted px-2 py-0.5 font-mono">#{chunk.chunkIndex}</span>
                {chunk.title && <span className="font-medium text-foreground">{chunk.title}</span>}
              </div>
              <span className="text-xs text-muted-foreground">{chunk.tokenCount} tokens</span>
            </div>
            <div className="text-sm leading-relaxed whitespace-pre-wrap">{chunk.content}</div>
            <div className="mt-2 text-xs text-muted-foreground">
              <a href={chunk.pageUrl} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
                {chunk.pageUrl}
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setOffset(Math.max(0, offset - limit))}
            disabled={offset === 0}
            className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-30 hover:bg-muted"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">{currentPage} / {totalPages}</span>
          <button
            onClick={() => setOffset(offset + limit)}
            disabled={offset + limit >= total}
            className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-30 hover:bg-muted"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Crawl Tab ────────────────────────────────────────────────── */

function CrawlTab({ events, isRunning, currentStatus, onRefresh }: {
  events: CrawlEvent[];
  isRunning: boolean;
  currentStatus: string;
  onRefresh: () => void;
}) {
  const pagesCrawled = events.filter((e) => e.type === 'page_crawled').length;
  const totalPages = [...events].reverse().find((e) => e.type === 'page_crawled')?.totalFound ?? 0;
  const lastEvent = events[events.length - 1];

  if (events.length === 0 && !isRunning) {
    return (
      <div className="rounded-lg border border-border p-8 text-center text-muted-foreground">
        Click &quot;Start Crawl&quot; to begin crawling. Live progress will appear here.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Status */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
        <div className="flex items-center gap-2">
          {isRunning && <div className="h-2 w-2 animate-pulse rounded-full bg-green-500" />}
          <span className="text-sm font-medium">{currentStatus}</span>
        </div>
        {isRunning && <span className="text-xs text-muted-foreground">Live</span>}
      </div>

      {/* Progress bar */}
      {isRunning && totalPages > 0 && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-blue-500 transition-all duration-300" style={{ width: `${Math.min((pagesCrawled / totalPages) * 100, 100)}%` }} />
        </div>
      )}

      {/* Event log */}
      <div className="max-h-[500px] space-y-1 overflow-y-auto rounded-lg bg-black/30 p-4 font-mono text-xs">
        {events.map((event, i) => (
          <EventLine key={i} event={event} />
        ))}
        {isRunning && <div className="animate-pulse text-muted-foreground">Waiting for next event...</div>}
      </div>

      {!isRunning && lastEvent?.type === 'completed' && (
        <button onClick={onRefresh} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700">
          Refresh Stats
        </button>
      )}
    </div>
  );
}

/* ─── Shared Components ────────────────────────────────────────── */

function StatCard({ label, value, color }: { label: string; value: any; color?: string }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className={`mt-1 text-lg font-semibold ${color || ''}`}>{value}</div>
    </div>
  );
}

function EventLine({ event }: { event: CrawlEvent }) {
  switch (event.type) {
    case 'started':
      return <div className="text-blue-400">&#9654; Started crawling {event.url}</div>;
    case 'page_crawled':
      return (
        <div className="text-green-400">
          &#10003; [{event.pageIndex}/{event.totalFound}] {event.title}
          <span className="ml-2 text-muted-foreground">{event.url}</span>
        </div>
      );
    case 'seo_extracted':
      return (
        <div className={`${(event.seoScore ?? 0) >= 70 ? 'text-green-400' : (event.seoScore ?? 0) >= 40 ? 'text-yellow-400' : 'text-red-400'}`}>
          &nbsp; &#8627; SEO: {event.seoScore}/100
        </div>
      );
    case 'page_chunked':
      return <div className="text-cyan-400">&nbsp; &#8627; {event.chunks} chunks</div>;
    case 'embedding_start':
      return <div className="text-purple-400">&#9881; Generating embeddings for {event.totalChunks} chunks...</div>;
    case 'embedding_done':
      return <div className="text-purple-400">&#10003; Embeddings complete</div>;
    case 'completed':
      return <div className="font-bold text-green-500">&#10004; Crawl complete: {event.pages} pages, {event.chunks} chunks</div>;
    case 'error':
      return <div className="text-red-500">&#10008; Error: {event.message}</div>;
    default:
      return <div className="text-muted-foreground">{JSON.stringify(event)}</div>;
  }
}
