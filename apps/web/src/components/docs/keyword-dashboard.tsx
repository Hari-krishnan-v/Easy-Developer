'use client';

import { useState, useMemo, useCallback } from 'react';
import { useSourceKeywords } from '@/hooks/use-docs';

/* ─── Types ───────────────────────────────────────────────────────── */

interface Keyword {
  id: string;
  keyword: string;
  category: string;
  frequency: number;
  pageCount: number;
  pages: { url: string; title: string }[];
  relevance: number;
}

interface KeywordsData {
  total: number;
  categories: Record<string, Keyword[]>;
  categoryStats: { category: string; count: number; topKeywords: string[] }[];
  allKeywords: Keyword[];
}

/* ─── Category config ─────────────────────────────────────────────── */

const CATEGORY_CONFIG: Record<string, { label: string; color: string; bgColor: string; description: string }> = {
  meta: {
    label: 'Meta Keywords',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10 border-blue-500/20',
    description: 'Keywords from meta tags',
  },
  title: {
    label: 'Title Keywords',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10 border-purple-500/20',
    description: 'Extracted from page titles and meta descriptions',
  },
  heading: {
    label: 'Heading Keywords',
    color: 'text-green-400',
    bgColor: 'bg-green-500/10 border-green-500/20',
    description: 'Found in H1, H2, H3 tags',
  },
  content: {
    label: 'Content Keywords',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10 border-orange-500/20',
    description: 'High-frequency terms from page content',
  },
  long_tail: {
    label: 'Long-tail Phrases',
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/10 border-pink-500/20',
    description: 'Multi-word phrases from titles and headings',
  },
};

/* ─── Main Component ──────────────────────────────────────────────── */

export function KeywordDashboard({ sourceId }: { sourceId: string }) {
  const { data, isLoading } = useSourceKeywords(sourceId);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'frequency' | 'pageCount' | 'relevance' | 'alpha'>('frequency');
  const [copied, setCopied] = useState<string | null>(null);

  const kwData = data as KeywordsData | undefined;

  const filteredKeywords = useMemo(() => {
    if (!kwData) return [];
    let keywords = activeCategory === 'all'
      ? kwData.allKeywords
      : (kwData.categories[activeCategory] || []);

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      keywords = keywords.filter((kw) => kw.keyword.toLowerCase().includes(q));
    }

    return [...keywords].sort((a, b) => {
      if (sortBy === 'frequency') return b.frequency - a.frequency;
      if (sortBy === 'pageCount') return b.pageCount - a.pageCount;
      if (sortBy === 'relevance') return b.relevance - a.relevance;
      return a.keyword.localeCompare(b.keyword);
    });
  }, [kwData, activeCategory, searchQuery, sortBy]);

  const copyToClipboard = useCallback((text: string, id?: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id || text);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  const copyAllKeywords = useCallback((format: 'plain' | 'csv' | 'json') => {
    if (!filteredKeywords.length) return;

    let text = '';
    if (format === 'plain') {
      text = filteredKeywords.map((kw) => kw.keyword).join('\n');
    } else if (format === 'csv') {
      text = 'keyword,category,frequency,page_count,relevance\n' +
        filteredKeywords
          .map((kw) => `"${kw.keyword}","${kw.category}",${kw.frequency},${kw.pageCount},${kw.relevance.toFixed(3)}`)
          .join('\n');
    } else {
      text = JSON.stringify(
        filteredKeywords.map((kw) => ({
          keyword: kw.keyword,
          category: kw.category,
          frequency: kw.frequency,
          pageCount: kw.pageCount,
          relevance: kw.relevance,
          pages: kw.pages,
        })),
        null,
        2,
      );
    }

    copyToClipboard(text, `export-${format}`);
  }, [filteredKeywords, copyToClipboard]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <svg className="mr-3 h-5 w-5 animate-spin" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
        Loading keywords...
      </div>
    );
  }

  if (!kwData || kwData.total === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center text-muted-foreground">
        No keywords extracted yet. Crawl this source first to extract SEO keywords.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats overview */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Keywords" value={kwData.total} />
        {kwData.categoryStats.map((stat) => (
          <StatCard
            key={stat.category}
            label={CATEGORY_CONFIG[stat.category]?.label || stat.category}
            value={stat.count}
            color={CATEGORY_CONFIG[stat.category]?.color}
          />
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
        {/* Category filter */}
        <div className="flex flex-wrap gap-1.5">
          <FilterButton
            label="All"
            active={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
          />
          {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => (
            kwData.categories[key] && (
              <FilterButton
                key={key}
                label={cfg.label}
                active={activeCategory === key}
                onClick={() => setActiveCategory(key)}
                color={cfg.color}
              />
            )
          ))}
        </div>

        <div className="mx-1 hidden h-6 w-px bg-border sm:block" />

        {/* Search */}
        <input
          type="text"
          placeholder="Search keywords..."
          value={searchQuery}
          onChange={(e) => setSearchQuery((e.target as any).value)}
          className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring min-w-[160px]"
        />

        {/* Sort */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy((e.target as any).value)}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="frequency">Sort: Frequency</option>
          <option value="pageCount">Sort: Pages</option>
          <option value="relevance">Sort: Relevance</option>
          <option value="alpha">Sort: A-Z</option>
        </select>
      </div>

      {/* Export bar */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {filteredKeywords.length} keyword{filteredKeywords.length !== 1 ? 's' : ''}
        </span>
        <div className="ml-auto flex gap-2">
          <ExportButton
            label="Copy List"
            onClick={() => copyAllKeywords('plain')}
            active={copied === 'export-plain'}
          />
          <ExportButton
            label="Copy CSV"
            onClick={() => copyAllKeywords('csv')}
            active={copied === 'export-csv'}
          />
          <ExportButton
            label="Copy JSON"
            onClick={() => copyAllKeywords('json')}
            active={copied === 'export-json'}
          />
        </div>
      </div>

      {/* Keywords grid — grouped by category or flat */}
      {activeCategory === 'all' ? (
        <div className="space-y-6">
          {Object.entries(kwData.categories).map(([category, keywords]) => {
            const config = CATEGORY_CONFIG[category];
            const filtered = searchQuery
              ? keywords.filter((kw) => kw.keyword.toLowerCase().includes(searchQuery.toLowerCase()))
              : keywords;
            if (filtered.length === 0) return null;

            return (
              <CategorySection
                key={category}
                category={category}
                config={config}
                keywords={filtered}
                sortBy={sortBy}
                copied={copied}
                onCopy={copyToClipboard}
                onCopyAll={() => {
                  const text = filtered.map((kw) => kw.keyword).join(', ');
                  copyToClipboard(text, `cat-${category}`);
                }}
                copiedAll={copied === `cat-${category}`}
              />
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filteredKeywords.map((kw) => (
            <KeywordCard
              key={kw.id}
              keyword={kw}
              copied={copied === kw.id}
              onCopy={() => copyToClipboard(kw.keyword, kw.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Sub-components ──────────────────────────────────────────────── */

function StatCard({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="rounded-lg border border-border p-3 text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-xl font-bold ${color || ''}`}>{value}</div>
    </div>
  );
}

function FilterButton({
  label,
  active,
  onClick,
  color,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  color?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
      } ${color && !active ? color : ''}`}
    >
      {label}
    </button>
  );
}

function ExportButton({ label, onClick, active }: { label: string; onClick: () => void; active: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? 'border-green-500/50 bg-green-500/10 text-green-400'
          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
      }`}
    >
      {active ? 'Copied!' : label}
    </button>
  );
}

function CategorySection({
  category,
  config,
  keywords,
  sortBy,
  copied,
  onCopy,
  onCopyAll,
  copiedAll,
}: {
  category: string;
  config: { label: string; color: string; bgColor: string; description: string } | undefined;
  keywords: Keyword[];
  sortBy: string;
  copied: string | null;
  onCopy: (text: string, id?: string) => void;
  onCopyAll: () => void;
  copiedAll: boolean;
}) {
  const sorted = useMemo(() => {
    return [...keywords].sort((a, b) => {
      if (sortBy === 'frequency') return b.frequency - a.frequency;
      if (sortBy === 'pageCount') return b.pageCount - a.pageCount;
      if (sortBy === 'relevance') return b.relevance - a.relevance;
      return a.keyword.localeCompare(b.keyword);
    });
  }, [keywords, sortBy]);

  const label = config?.label || category;
  const color = config?.color || 'text-foreground';

  return (
    <div className={`rounded-lg border p-4 ${config?.bgColor || 'border-border'}`}>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className={`text-sm font-semibold ${color}`}>{label}</h3>
          {config?.description && (
            <p className="mt-0.5 text-xs text-muted-foreground">{config.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{keywords.length} keywords</span>
          <button
            onClick={onCopyAll}
            className={`rounded px-2 py-1 text-xs transition-colors ${
              copiedAll
                ? 'bg-green-500/20 text-green-400'
                : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {copiedAll ? 'Copied!' : 'Copy All'}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {sorted.map((kw) => (
          <KeywordTag
            key={kw.id}
            keyword={kw}
            copied={copied === kw.id}
            onCopy={() => onCopy(kw.keyword, kw.id)}
            categoryColor={color}
          />
        ))}
      </div>
    </div>
  );
}

function KeywordTag({
  keyword,
  copied,
  onCopy,
  categoryColor,
}: {
  keyword: Keyword;
  copied: boolean;
  onCopy: () => void;
  categoryColor: string;
}) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={onCopy}
        onMouseEnter={() => setShowDetails(true)}
        onMouseLeave={() => setShowDetails(false)}
        className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all ${
          copied
            ? 'border-green-500/50 bg-green-500/10 text-green-400'
            : 'border-border/50 bg-background/50 text-foreground hover:border-primary/50 hover:bg-primary/5'
        }`}
      >
        <span>{keyword.keyword}</span>
        <span className="text-muted-foreground">
          {keyword.frequency > 1 && (
            <span className="opacity-60">{keyword.frequency}x</span>
          )}
        </span>
        {copied && <span className="text-green-400">&#10003;</span>}
      </button>

      {/* Tooltip */}
      {showDetails && !copied && (
        <div className="absolute bottom-full left-1/2 z-50 mb-2 w-56 -translate-x-1/2 rounded-lg border border-border bg-background p-3 shadow-xl">
          <div className="text-sm font-medium">{keyword.keyword}</div>
          <div className="mt-1.5 grid grid-cols-2 gap-1 text-xs">
            <span className="text-muted-foreground">Frequency:</span>
            <span>{keyword.frequency}</span>
            <span className="text-muted-foreground">Pages:</span>
            <span>{keyword.pageCount}</span>
            <span className="text-muted-foreground">Relevance:</span>
            <span>{(keyword.relevance * 100).toFixed(0)}%</span>
          </div>
          {keyword.pages && keyword.pages.length > 0 && (
            <div className="mt-2 border-t border-border pt-2">
              <div className="text-xs text-muted-foreground">Found on:</div>
              {(keyword.pages as any[]).slice(0, 3).map((p: any, i: number) => (
                <div key={i} className="mt-0.5 truncate text-xs text-muted-foreground">
                  {p.title || p.url}
                </div>
              ))}
              {keyword.pages.length > 3 && (
                <div className="mt-0.5 text-xs text-muted-foreground">
                  +{keyword.pages.length - 3} more
                </div>
              )}
            </div>
          )}
          <div className="mt-2 text-center text-xs text-muted-foreground">Click to copy</div>
        </div>
      )}
    </div>
  );
}

function KeywordCard({
  keyword,
  copied,
  onCopy,
}: {
  keyword: Keyword;
  copied: boolean;
  onCopy: () => void;
}) {
  const config = CATEGORY_CONFIG[keyword.category];

  return (
    <div
      className={`group cursor-pointer rounded-lg border p-3 transition-colors hover:bg-muted/20 ${
        copied ? 'border-green-500/50 bg-green-500/5' : 'border-border'
      }`}
      onClick={onCopy}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{keyword.keyword}</div>
          <div className="mt-1 flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs ${config?.bgColor || 'bg-muted'} ${config?.color || ''}`}>
              {config?.label || keyword.category}
            </span>
          </div>
        </div>
        <div className="ml-2 text-right">
          {copied ? (
            <span className="text-xs text-green-400">Copied!</span>
          ) : (
            <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-100">Click to copy</span>
          )}
        </div>
      </div>
      <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
        <span>Freq: {keyword.frequency}</span>
        <span>Pages: {keyword.pageCount}</span>
        <span>Rel: {(keyword.relevance * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}
