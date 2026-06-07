'use client';

import { useState, useMemo } from 'react';
import { useSourceSeo, useSourceSeoSummary } from '@/hooks/use-docs';
import {
  BarChart,
  Bar,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
  PieChart,
  Pie,
} from 'recharts';

/* ─── Types ───────────────────────────────────────────────────────── */

interface SeoPage {
  id: string;
  url: string;
  title: string;
  titleLength: number;
  metaDescription: string;
  metaDescLength: number;
  h1Count: number;
  h2Count: number;
  h3Count: number;
  imgCount: number;
  imgWithoutAlt: number;
  internalLinks: number;
  externalLinks: number;
  wordCount: number;
  hasCanonical: boolean;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  loadTimeMs: number;
  contentLength: number;
  seoScore: number;
  issues: string;
}

interface SeoSummary {
  avgScore: number;
  totalPages: number;
  scoreDistribution: Record<string, number> | { range: string; count: number }[];
  commonIssues: { issue: string; count: number; percentage: number }[];
  bestPages: any[];
  worstPages: any[];
  metrics: {
    pagesWithTitle: number;
    pagesWithMetaDesc: number;
    pagesWithCanonical: number;
    pagesWithOg: number;
    avgWordCount: number;
    avgLoadTime: number;
    totalImages: number;
    imagesWithoutAlt: number;
  };
}

function normalizeDistribution(dist: SeoSummary['scoreDistribution']): { range: string; count: number }[] {
  if (Array.isArray(dist)) return dist;
  // Convert object { excellent: N, good: N, ... } to array
  const labels: Record<string, string> = {
    poor: '0-39',
    fair: '40-59',
    good: '60-79',
    excellent: '80-100',
  };
  return Object.entries(dist).map(([key, count]) => ({
    range: labels[key] || key,
    count: count as number,
  }));
}

/* ─── Colors ──────────────────────────────────────────────────────── */

const SCORE_COLORS = {
  red: '#ef4444',
  yellow: '#eab308',
  green: '#22c55e',
  blue: '#3b82f6',
};

function scoreColor(score: number): string {
  if (score < 40) return SCORE_COLORS.red;
  if (score < 70) return SCORE_COLORS.yellow;
  return SCORE_COLORS.green;
}

function scoreBadgeClass(score: number): string {
  if (score < 40) return 'bg-red-500/20 text-red-400';
  if (score < 70) return 'bg-yellow-500/20 text-yellow-400';
  return 'bg-green-500/20 text-green-400';
}

const BAR_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6'];

/* ─── Main Component ──────────────────────────────────────────────── */

export function SeoDashboard({ sourceId }: { sourceId: string }) {
  const { data: seoPages, isLoading: loadingPages } = useSourceSeo(sourceId);
  const { data: summary, isLoading: loadingSummary } = useSourceSeoSummary(sourceId);

  if (loadingPages || loadingSummary) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <svg className="mr-3 h-5 w-5 animate-spin" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
        Loading SEO data...
      </div>
    );
  }

  if (!summary || !seoPages || (Array.isArray(seoPages) && seoPages.length === 0)) {
    return (
      <div className="rounded-lg border border-border p-8 text-center text-muted-foreground">
        No SEO data available. Crawl this source first, then SEO analysis will be generated.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Score gauge + comparison cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ScoreGauge score={summary.avgScore} totalPages={summary.totalPages} />
        <div className="lg:col-span-2">
          <ComparisonCards summary={summary} />
        </div>
      </div>

      {/* Row 2: Score distribution + Radar chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ScoreDistributionChart distribution={normalizeDistribution(summary.scoreDistribution)} />
        <MetricsRadar summary={summary} />
      </div>

      {/* Row 3: Common issues */}
      <CommonIssues issues={summary.commonIssues} />

      {/* Row 4: Page rankings table */}
      <PageRankingsTable pages={seoPages} />
    </div>
  );
}

/* ─── Score Gauge ─────────────────────────────────────────────────── */

function ScoreGauge({ score, totalPages }: { score: number; totalPages: number }) {
  const roundedScore = Math.round(score);
  const color = scoreColor(roundedScore);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (roundedScore / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border p-6">
      <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Overall SEO Score
      </h3>
      <div className="relative h-36 w-36">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/30" />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold" style={{ color }}>{roundedScore}</span>
          <span className="text-xs text-muted-foreground">/100</span>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{totalPages} pages analyzed</p>
    </div>
  );
}

/* ─── Comparison Cards ────────────────────────────────────────────── */

function ComparisonCards({ summary }: { summary: SeoSummary }) {
  const { metrics, totalPages } = summary;

  const metaDescPct = totalPages > 0 ? Math.round((metrics.pagesWithMetaDesc / totalPages) * 100) : 0;
  const canonicalPct = totalPages > 0 ? Math.round((metrics.pagesWithCanonical / totalPages) * 100) : 0;
  const imgAltPct = metrics.totalImages > 0
    ? Math.round(((metrics.totalImages - metrics.imagesWithoutAlt) / metrics.totalImages) * 100)
    : 100;

  const cards = [
    {
      label: 'Meta Descriptions',
      value: `${metrics.pagesWithMetaDesc}/${totalPages}`,
      pct: metaDescPct,
      sub: `${metaDescPct}% coverage`,
    },
    {
      label: 'Canonical URLs',
      value: `${metrics.pagesWithCanonical}/${totalPages}`,
      pct: canonicalPct,
      sub: `${canonicalPct}% coverage`,
    },
    {
      label: 'Avg Load Time',
      value: `${Math.round(metrics.avgLoadTime)}ms`,
      pct: metrics.avgLoadTime < 1000 ? 90 : metrics.avgLoadTime < 3000 ? 60 : 30,
      sub: metrics.avgLoadTime < 1000 ? 'Fast' : metrics.avgLoadTime < 3000 ? 'Moderate' : 'Slow',
    },
    {
      label: 'Image Alt Compliance',
      value: `${metrics.totalImages - metrics.imagesWithoutAlt}/${metrics.totalImages}`,
      pct: imgAltPct,
      sub: `${imgAltPct}% have alt text`,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-lg border border-border p-4">
          <div className="text-xs text-muted-foreground">{card.label}</div>
          <div className="mt-1 text-xl font-bold">{card.value}</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/30">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${card.pct}%`,
                backgroundColor: scoreColor(card.pct),
              }}
            />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{card.sub}</div>
        </div>
      ))}
    </div>
  );
}

/* ─── Score Distribution Chart ────────────────────────────────────── */

function ScoreDistributionChart({ distribution }: { distribution: { range: string; count: number }[] }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Score Distribution
      </h3>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={distribution} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <XAxis
            dataKey="range"
            tick={{ fill: '#a1a1aa', fontSize: 12 }}
            axisLine={{ stroke: '#3f3f46' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#a1a1aa', fontSize: 12 }}
            axisLine={{ stroke: '#3f3f46' }}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #3f3f46',
              borderRadius: '8px',
              color: '#fafafa',
            }}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {distribution.map((_entry, index) => (
              <Cell key={index} fill={BAR_COLORS[index % BAR_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ─── Metrics Radar Chart ─────────────────────────────────────────── */

function MetricsRadar({ summary }: { summary: SeoSummary }) {
  const { metrics, totalPages } = summary;

  const radarData = [
    { metric: 'Title', value: totalPages > 0 ? Math.round((metrics.pagesWithTitle / totalPages) * 100) : 0 },
    { metric: 'Description', value: totalPages > 0 ? Math.round((metrics.pagesWithMetaDesc / totalPages) * 100) : 0 },
    { metric: 'Headings', value: Math.min(100, Math.round((metrics.avgWordCount / 10))) },
    { metric: 'Images', value: metrics.totalImages > 0 ? Math.round(((metrics.totalImages - metrics.imagesWithoutAlt) / metrics.totalImages) * 100) : 100 },
    { metric: 'Links', value: Math.min(100, summary.avgScore + 10) },
    { metric: 'Technical', value: totalPages > 0 ? Math.round(((metrics.pagesWithCanonical + metrics.pagesWithOg) / (totalPages * 2)) * 100) : 0 },
  ];

  return (
    <div className="rounded-lg border border-border p-4">
      <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        SEO Metrics Overview
      </h3>
      <ResponsiveContainer width="100%" height={250}>
        <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
          <PolarGrid stroke="#3f3f46" />
          <PolarAngleAxis
            dataKey="metric"
            tick={{ fill: '#a1a1aa', fontSize: 12 }}
          />
          <Radar
            dataKey="value"
            stroke={SCORE_COLORS.blue}
            fill={SCORE_COLORS.blue}
            fillOpacity={0.2}
            strokeWidth={2}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #3f3f46',
              borderRadius: '8px',
              color: '#fafafa',
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ─── Common Issues ───────────────────────────────────────────────── */

function CommonIssues({ issues }: { issues: SeoSummary['commonIssues'] }) {
  if (!issues || issues.length === 0) return null;

  const sorted = [...issues].sort((a, b) => b.count - a.count);
  const maxCount = sorted[0]?.count ?? 1;

  return (
    <div className="rounded-lg border border-border p-4">
      <h3 className="mb-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Common Issues
      </h3>
      <div className="space-y-3">
        {sorted.map((item, i) => (
          <div key={i}>
            <div className="flex items-center justify-between text-sm">
              <span className="text-foreground">{item.issue}</span>
              <span className="ml-2 whitespace-nowrap text-xs text-muted-foreground">
                {item.count} pages ({item.percentage}%)
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted/30">
              <div
                className="h-full rounded-full bg-red-500/70 transition-all duration-500"
                style={{ width: `${(item.count / maxCount) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Page Rankings Table ─────────────────────────────────────────── */

type SortKey = 'seoScore' | 'title' | 'issues';
type SortDir = 'asc' | 'desc';

function PageRankingsTable({ pages }: { pages: SeoPage[] }) {
  const [sortKey, setSortKey] = useState<SortKey>('seoScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const parseIssues = (issues: string): string[] => {
    try {
      const parsed = JSON.parse(issues);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const sorted = useMemo(() => {
    const arr = Array.isArray(pages) ? [...pages] : [];
    return arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'seoScore') cmp = a.seoScore - b.seoScore;
      else if (sortKey === 'title') cmp = (a.title || '').localeCompare(b.title || '');
      else if (sortKey === 'issues') cmp = parseIssues(a.issues).length - parseIssues(b.issues).length;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [pages, sortKey, sortDir]);

  const sortIndicator = (key: SortKey) => {
    if (sortKey !== key) return '';
    return sortDir === 'asc' ? ' \u25B2' : ' \u25BC';
  };

  return (
    <div className="rounded-lg border border-border">
      <h3 className="border-b border-border px-4 py-3 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
        Page Rankings
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th
                className="cursor-pointer px-4 py-3 hover:text-foreground"
                onClick={() => toggleSort('title')}
              >
                Title{sortIndicator('title')}
              </th>
              <th
                className="cursor-pointer px-4 py-3 text-center hover:text-foreground"
                onClick={() => toggleSort('seoScore')}
              >
                Score{sortIndicator('seoScore')}
              </th>
              <th
                className="cursor-pointer px-4 py-3 text-center hover:text-foreground"
                onClick={() => toggleSort('issues')}
              >
                Issues{sortIndicator('issues')}
              </th>
              <th className="px-4 py-3 text-center">Details</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((page) => {
              const issuesList = parseIssues(page.issues);
              const isExpanded = expandedRow === page.id;
              return (
                <PageRow
                  key={page.id}
                  page={page}
                  issuesList={issuesList}
                  isExpanded={isExpanded}
                  onToggle={() => setExpandedRow(isExpanded ? null : page.id)}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PageRow({
  page,
  issuesList,
  isExpanded,
  onToggle,
}: {
  page: SeoPage;
  issuesList: string[];
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr className="border-b border-border/50 hover:bg-muted/20">
        <td className="max-w-xs px-4 py-3">
          <div className="truncate font-medium" title={page.title || page.url}>
            {page.title || 'Untitled'}
          </div>
          <div className="truncate text-xs text-muted-foreground">{page.url}</div>
        </td>
        <td className="px-4 py-3 text-center">
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${scoreBadgeClass(page.seoScore)}`}>
            {page.seoScore}
          </span>
        </td>
        <td className="px-4 py-3 text-center">
          <span className="text-muted-foreground">{issuesList.length}</span>
        </td>
        <td className="px-4 py-3 text-center">
          <button
            onClick={onToggle}
            className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {isExpanded ? 'Hide' : 'Show'}
          </button>
        </td>
      </tr>
      {isExpanded && (
        <tr className="border-b border-border/50 bg-muted/10">
          <td colSpan={4} className="px-4 py-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <MiniStat label="Title Length" value={page.titleLength} />
              <MiniStat label="Meta Desc Length" value={page.metaDescLength} />
              <MiniStat label="Word Count" value={page.wordCount} />
              <MiniStat label="Load Time" value={`${page.loadTimeMs}ms`} />
              <MiniStat label="H1 Count" value={page.h1Count} />
              <MiniStat label="H2 Count" value={page.h2Count} />
              <MiniStat label="H3 Count" value={page.h3Count} />
              <MiniStat label="Images" value={`${page.imgCount} (${page.imgWithoutAlt} no alt)`} />
              <MiniStat label="Internal Links" value={page.internalLinks} />
              <MiniStat label="External Links" value={page.externalLinks} />
              <MiniStat label="Has Canonical" value={page.hasCanonical ? 'Yes' : 'No'} />
              <MiniStat label="Has OG Tags" value={page.ogTitle ? 'Yes' : 'No'} />
            </div>
            {issuesList.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 text-xs font-semibold text-muted-foreground">Issues:</div>
                <div className="flex flex-wrap gap-2">
                  {issuesList.map((issue, i) => (
                    <span key={i} className="rounded-full bg-red-500/10 px-2.5 py-1 text-xs text-red-400">
                      {issue}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}
