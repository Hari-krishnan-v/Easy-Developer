'use client';

import { usePathname } from 'next/navigation';
import { Search, Bell, Command } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

const breadcrumbMap: Record<string, string> = {
  dashboard: 'Dashboard',
  chat: 'AI Chat',
  docs: 'Documentation',
  tools: 'Dev Tools',
  settings: 'Settings',
  repos: 'Repositories',
  security: 'Security',
  training: 'Training',
  personalization: 'Personalization',
  voice: 'Voice',
  activity: 'Activity Tracker',
  guide: 'Guide & Docs',
  'api-to-interface': 'API to Interface',
  'code-convert': 'Code Converter',
  'error-debug': 'Error Debugger',
  snippet: 'Snippet Generator',
};

const searchItems = [
  { label: 'Dashboard', href: '/dashboard', section: 'Pages' },
  { label: 'AI Chat', href: '/chat', section: 'Pages' },
  { label: 'Documentation', href: '/docs', section: 'Pages' },
  { label: 'Dev Tools', href: '/tools', section: 'Pages' },
  { label: 'Repositories', href: '/repos', section: 'Pages' },
  { label: 'Security Scanner', href: '/security', section: 'Pages' },
  { label: 'Model Training', href: '/training', section: 'Pages' },
  { label: 'Personalization', href: '/personalization', section: 'Pages' },
  { label: 'Voice Assistant', href: '/voice', section: 'Pages' },
  { label: 'Activity Tracker', href: '/activity', section: 'Pages' },
  { label: 'Guide & Docs', href: '/guide', section: 'Pages' },
  { label: 'Settings', href: '/settings', section: 'Pages' },
  { label: 'API to Interface', href: '/tools/api-to-interface', section: 'Tools' },
  { label: 'Code Converter', href: '/tools/code-convert', section: 'Tools' },
  { label: 'Error Debugger', href: '/tools/error-debug', section: 'Tools' },
  { label: 'Snippet Generator', href: '/tools/snippet', section: 'Tools' },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Cmd+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  // Build breadcrumb
  const segments = pathname.split('/').filter(Boolean);
  const breadcrumbs = segments.map((seg, i) => ({
    label: breadcrumbMap[seg] || seg,
    href: '/' + segments.slice(0, i + 1).join('/'),
    isLast: i === segments.length - 1,
  }));

  const filtered = searchItems.filter(
    (item) => item.label.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <header className="flex h-14 items-center justify-between border-b border-border/50 px-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-sm">
          {breadcrumbs.map((crumb, i) => (
            <div key={i} className="flex items-center gap-1.5">
              {i > 0 && <span className="text-muted-foreground/40">/</span>}
              {crumb.isLast ? (
                <span className="font-medium text-foreground">{crumb.label}</span>
              ) : (
                <button
                  onClick={() => router.push(crumb.href)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  {crumb.label}
                </button>
              )}
            </div>
          ))}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {/* Search trigger */}
          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-border/50 bg-accent/50 px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search...</span>
            <kbd className="hidden rounded border border-border/50 bg-background px-1.5 py-0.5 text-[10px] font-mono sm:inline-block">
              <Command className="inline h-2.5 w-2.5" />K
            </kbd>
          </button>

          {/* Notifications */}
          <button className="relative rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
          </button>
        </div>
      </header>

      {/* Command palette overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-border/50 bg-card shadow-2xl animate-scale-in">
            {/* Search input */}
            <div className="flex items-center gap-3 border-b border-border/50 px-4 py-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages, tools..."
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered.length > 0) {
                    router.push(filtered[0].href);
                    setSearchOpen(false);
                    setQuery('');
                  }
                }}
              />
              <kbd className="rounded border border-border/50 bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-72 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">No results found</div>
              ) : (
                <>
                  {['Pages', 'Tools'].map((section) => {
                    const items = filtered.filter((i) => i.section === section);
                    if (items.length === 0) return null;
                    return (
                      <div key={section}>
                        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                          {section}
                        </div>
                        {items.map((item) => (
                          <button
                            key={item.href}
                            onClick={() => { router.push(item.href); setSearchOpen(false); setQuery(''); }}
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
