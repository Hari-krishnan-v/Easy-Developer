'use client';

import { useState } from 'react';
import { useReportPreview, useDownloadReport } from '@/hooks/use-docs';

export function ReportPreview({ sourceId }: { sourceId: string }) {
  const { data, isLoading, error } = useReportPreview(sourceId, true);
  const downloadReport = useDownloadReport(sourceId);
  const [expandedPage, setExpandedPage] = useState<string | null>(null);

  if (isLoading) return <div className="text-muted-foreground">Generating report preview...</div>;
  if (error) return <div className="text-red-500">Failed to load report: {(error as Error).message}</div>;
  if (!data) return <div className="text-muted-foreground">No data available. Crawl this source first.</div>;

  const priorityColor = (p: string) =>
    p === 'critical' ? 'bg-red-500/20 text-red-400' :
    p === 'high' ? 'bg-amber-500/20 text-amber-400' :
    p === 'medium' ? 'bg-blue-500/20 text-blue-400' :
    'bg-gray-500/20 text-gray-400';

  const scoreColor = (s: number) =>
    s >= 80 ? 'text-green-500' : s >= 60 ? 'text-blue-500' : s >= 40 ? 'text-amber-500' : 'text-red-500';

  const statusIcon = (status: string) =>
    status === 'pass' ? '\u2705' : status === 'warn' ? '\u26A0\uFE0F' : '\u274C';

  return (
    <div className="space-y-8">
      {/* Download button */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Report Preview</h2>
        <button
          onClick={() => downloadReport.mutate()}
          disabled={downloadReport.isPending}
          className="rounded-lg bg-green-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
        >
          {downloadReport.isPending ? 'Generating PDF...' : 'Download PDF Report'}
        </button>
      </div>

      {/* ── Executive Summary ─────────────────────── */}
      <section className="rounded-xl border border-border p-6 space-y-4">
        <h3 className="text-lg font-semibold">Executive Summary</h3>

        <div className="flex items-center gap-6">
          <div className="flex flex-col items-center rounded-xl border border-border p-4 min-w-[120px]">
            <span className={`text-4xl font-bold ${scoreColor(data.summary.avgScore)}`}>{data.summary.avgScore}</span>
            <span className="text-xs text-muted-foreground mt-1">out of 100</span>
            <span className={`mt-1 rounded-full px-3 py-0.5 text-xs font-semibold ${
              data.summary.grade === 'A' ? 'bg-green-500/20 text-green-400' :
              data.summary.grade === 'B' ? 'bg-blue-500/20 text-blue-400' :
              data.summary.grade === 'C' ? 'bg-amber-500/20 text-amber-400' :
              'bg-red-500/20 text-red-400'
            }`}>
              Grade {data.summary.grade} — {data.summary.gradeLabel}
            </span>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniStat label="Pages" value={data.summary.totalPages} />
            <MiniStat label="Total Words" value={data.summary.totalWords.toLocaleString()} />
            <MiniStat label="Avg Load Time" value={`${data.summary.avgLoadTime}ms`} />
            <MiniStat label="Images w/o Alt" value={`${data.summary.imagesWithoutAlt}/${data.summary.totalImages}`} />
          </div>
        </div>

        {/* Score distribution */}
        <div className="grid grid-cols-4 gap-2">
          <DistBar label="Excellent" count={data.summary.distribution.excellent} total={data.summary.totalPages} color="bg-green-500" />
          <DistBar label="Good" count={data.summary.distribution.good} total={data.summary.totalPages} color="bg-blue-500" />
          <DistBar label="Fair" count={data.summary.distribution.fair} total={data.summary.totalPages} color="bg-amber-500" />
          <DistBar label="Poor" count={data.summary.distribution.poor} total={data.summary.totalPages} color="bg-red-500" />
        </div>
      </section>

      {/* ── Documentation Overview ────────────────── */}
      <section className="rounded-xl border border-border p-6 space-y-4">
        <h3 className="text-lg font-semibold">Documentation Overview</h3>
        <div className="grid grid-cols-3 gap-3">
          <MiniStat label="Total Pages" value={data.docSummary.totalPages} />
          <MiniStat label="Total Words" value={data.docSummary.totalWords.toLocaleString()} />
          <MiniStat label="Avg Words/Page" value={data.docSummary.avgWordsPerPage} />
        </div>

        {data.docSummary.topics.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2 text-muted-foreground">Topics</h4>
            <div className="flex flex-wrap gap-1.5">
              {data.docSummary.topics.slice(0, 20).map((t: string, i: number) => (
                <span key={i} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs text-primary">{t}</span>
              ))}
            </div>
          </div>
        )}

        {data.docSummary.contentPreview?.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground">Content Preview</h4>
            {data.docSummary.contentPreview.map((p: any, i: number) => (
              <div key={i} className="rounded-lg bg-muted/30 p-3">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{p.title}</span>
                  <span className="text-xs text-muted-foreground">{p.wordCount} words</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">{p.preview}...</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Common Issues & Fixes ─────────────────── */}
      {data.commonIssues?.length > 0 && (
        <section className="rounded-xl border border-border p-6 space-y-4">
          <h3 className="text-lg font-semibold">Common Issues & How to Fix</h3>
          <div className="space-y-3">
            {data.commonIssues.map((issue: any, i: number) => (
              <div key={i} className="rounded-lg border border-border p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${priorityColor(issue.priority)}`}>
                      {issue.priority}
                    </span>
                    <span className="text-sm font-medium">{issue.issue}</span>
                  </div>
                  <span className="whitespace-nowrap text-xs text-muted-foreground">
                    {issue.count} pages ({issue.percentage}%)
                  </span>
                </div>

                <div className="rounded bg-green-500/5 px-3 py-2 text-xs text-green-400">
                  <span className="font-semibold">Fix: </span>{issue.fix}
                </div>

                <div className="flex flex-wrap gap-1 text-[10px] text-muted-foreground">
                  <span>Affected:</span>
                  {issue.affectedPages.map((url: string, j: number) => (
                    <a key={j} href={url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline truncate max-w-[200px]">
                      {new URL(url).pathname}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Page-by-Page Analysis ─────────────────── */}
      {data.pageAnalysis?.length > 0 && (
        <section className="rounded-xl border border-border p-6 space-y-4">
          <h3 className="text-lg font-semibold">Page-by-Page Analysis</h3>
          <div className="space-y-2">
            {data.pageAnalysis.map((page: any) => (
              <div key={page.url} className="rounded-lg border border-border">
                <button
                  onClick={() => setExpandedPage(expandedPage === page.url ? null : page.url)}
                  className="flex w-full items-center justify-between p-3 text-left hover:bg-muted/30"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-lg font-bold ${scoreColor(page.score)}`}>{page.score}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{page.title}</div>
                      <div className="text-[10px] text-muted-foreground truncate">{page.url}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {page.missingForFullScore.length > 0 && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-400">
                        {page.missingForFullScore.length} missing
                      </span>
                    )}
                    <span className="text-muted-foreground">{expandedPage === page.url ? '\u25B2' : '\u25BC'}</span>
                  </div>
                </button>

                {expandedPage === page.url && (
                  <div className="border-t border-border p-4 space-y-4">
                    {/* Checklist */}
                    <div>
                      <h4 className="text-xs font-semibold text-muted-foreground mb-2">SEO Checklist</h4>
                      <div className="grid gap-1">
                        {page.checklist.map((item: any, i: number) => (
                          <div key={i} className="flex items-center gap-2 text-xs">
                            <span>{statusIcon(item.status)}</span>
                            <span className="font-medium w-28">{item.item}</span>
                            <span className="text-muted-foreground">{item.details}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Missing for full score */}
                    {page.missingForFullScore.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-amber-400 mb-2">Missing for 100/100</h4>
                        <div className="space-y-1">
                          {page.missingForFullScore.map((item: string, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span className="text-red-400">{'\u2717'}</span>
                              <span>{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Metrics */}
                    <div>
                      <h4 className="text-xs font-semibold text-muted-foreground mb-2">Metrics</h4>
                      <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-5">
                        <MetricBadge label="Words" value={page.metrics.wordCount} />
                        <MetricBadge label="Title" value={`${page.metrics.titleLength} chars`} />
                        <MetricBadge label="Meta Desc" value={`${page.metrics.metaDescLength} chars`} />
                        <MetricBadge label="H1/H2/H3" value={`${page.metrics.h1Count}/${page.metrics.h2Count}/${page.metrics.h3Count}`} />
                        <MetricBadge label="Images" value={`${page.metrics.imgCount} (${page.metrics.imgWithoutAlt} no alt)`} />
                        <MetricBadge label="Links" value={`${page.metrics.internalLinks}int / ${page.metrics.externalLinks}ext`} />
                        <MetricBadge label="Load Time" value={`${page.metrics.loadTimeMs}ms`} />
                        <MetricBadge label="Canonical" value={page.metrics.hasCanonical ? 'Yes' : 'No'} />
                        <MetricBadge label="OG Tags" value={page.metrics.ogTitle ? 'Yes' : 'No'} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Suggested Keywords ────────────────────── */}
      {data.suggestedKeywords && (
        <section className="rounded-xl border border-border p-6 space-y-4">
          <h3 className="text-lg font-semibold">Suggested Keywords Strategy</h3>

          {data.suggestedKeywords.primary?.length > 0 && (
            <KeywordGroup label="Primary Keywords (from titles)" keywords={data.suggestedKeywords.primary} color="bg-green-500/20 text-green-400" />
          )}
          {data.suggestedKeywords.secondary?.length > 0 && (
            <KeywordGroup label="Secondary Keywords (from headings)" keywords={data.suggestedKeywords.secondary} color="bg-blue-500/20 text-blue-400" />
          )}
          {data.suggestedKeywords.longTail?.length > 0 && (
            <KeywordGroup label="Long-tail Phrases" keywords={data.suggestedKeywords.longTail} color="bg-purple-500/20 text-purple-400" />
          )}

          {data.suggestedKeywords.contentGaps?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-amber-400 mb-2">Content Gaps & Opportunities</h4>
              <div className="space-y-1">
                {data.suggestedKeywords.contentGaps.map((gap: string, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <span className="text-amber-400 mt-0.5">{'\u26A0'}</span>
                    <span>{gap}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── Best & Worst Pages ────────────────────── */}
      <div className="grid gap-6 md:grid-cols-2">
        {data.bestPages?.length > 0 && (
          <section className="rounded-xl border border-green-500/30 p-6 space-y-3">
            <h3 className="text-lg font-semibold text-green-500">Top Performing Pages</h3>
            {data.bestPages.map((p: any, i: number) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-lg font-bold text-green-500">{p.score}</span>
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{p.title || 'Untitled'}</div>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-400 hover:underline truncate block">{p.url}</a>
                </div>
              </div>
            ))}
          </section>
        )}

        {data.worstPages?.length > 0 && (
          <section className="rounded-xl border border-red-500/30 p-6 space-y-3">
            <h3 className="text-lg font-semibold text-red-500">Pages Needing Improvement</h3>
            {data.worstPages.map((p: any, i: number) => (
              <div key={i} className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-red-500">{p.score}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{p.title || 'Untitled'}</div>
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-400 hover:underline truncate block">{p.url}</a>
                  </div>
                </div>
                {p.missingItems?.length > 0 && (
                  <div className="ml-10 space-y-0.5">
                    {p.missingItems.slice(0, 3).map((item: string, j: number) => (
                      <div key={j} className="text-[10px] text-muted-foreground flex gap-1">
                        <span className="text-red-400">{'\u2022'}</span> {item}
                      </div>
                    ))}
                    {p.missingItems.length > 3 && (
                      <div className="text-[10px] text-muted-foreground">+{p.missingItems.length - 3} more</div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
      </div>

      {/* Bottom download */}
      <div className="flex justify-center pb-4">
        <button
          onClick={() => downloadReport.mutate()}
          disabled={downloadReport.isPending}
          className="rounded-lg bg-green-600 px-6 py-3 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
        >
          {downloadReport.isPending ? 'Generating PDF...' : 'Download Full PDF Report'}
        </button>
      </div>
    </div>
  );
}

/* ─── Small helper components ─────────────────────────────────── */

function MiniStat({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-lg bg-muted/30 p-3">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold mt-0.5">{value}</div>
    </div>
  );
}

function DistBar({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="rounded-lg bg-muted/30 p-2">
      <div className="flex justify-between text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{count}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-muted">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function MetricBadge({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded bg-muted/50 px-2 py-1">
      <div className="text-[9px] text-muted-foreground">{label}</div>
      <div className="text-[11px] font-medium">{value}</div>
    </div>
  );
}

function KeywordGroup({ label, keywords, color }: { label: string; keywords: string[]; color: string }) {
  return (
    <div>
      <h4 className="text-sm font-semibold mb-2 text-muted-foreground">{label}</h4>
      <div className="flex flex-wrap gap-1.5">
        {keywords.map((kw: string, i: number) => (
          <span key={i} className={`rounded-full px-2.5 py-0.5 text-xs ${color}`}>{kw}</span>
        ))}
      </div>
    </div>
  );
}
