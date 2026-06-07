'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import {
  LayoutDashboard,
  MessageSquare,
  FileText,
  Wrench,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  FolderGit2,
  Shield,
  GraduationCap,
  Brain,
  Mic,
  Activity,
  BookOpen,
} from 'lucide-react';
import { useState } from 'react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'Main' },
  { href: '/chat', label: 'AI Chat', icon: MessageSquare, section: 'Main' },
  { href: '/docs', label: 'Documentation', icon: FileText, section: 'Main' },
  { href: '/tools', label: 'Dev Tools', icon: Wrench, section: 'Main' },
  { href: '/repos', label: 'Repositories', icon: FolderGit2, section: 'Analysis' },
  { href: '/security', label: 'Security', icon: Shield, section: 'Analysis' },
  { href: '/training', label: 'Training', icon: GraduationCap, section: 'Advanced' },
  { href: '/personalization', label: 'Personalization', icon: Brain, section: 'Advanced' },
  { href: '/voice', label: 'Voice', icon: Mic, section: 'Advanced' },
  { href: '/activity', label: 'Activity', icon: Activity, section: 'System' },
  { href: '/guide', label: 'Guide', icon: BookOpen, section: 'System' },
  { href: '/settings', label: 'Settings', icon: Settings, section: 'System' },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const initials = user?.name
    ? user.name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  return (
    <aside
      className={`group relative flex flex-col border-r border-border/50 bg-card transition-all duration-300 ${
        collapsed ? 'w-[68px]' : 'w-[240px]'
      }`}
    >
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-border/50 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Sparkles className="h-4 w-4 text-primary" />
        </div>
        {!collapsed && (
          <span className="text-sm font-semibold tracking-tight animate-fade-in">
            Easy Developer
          </span>
        )}
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-md hover:bg-accent hover:text-foreground transition-colors"
      >
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {(['Main', 'Analysis', 'Advanced', 'System'] as const).map((section) => {
          const items = navItems.filter((i) => i.section === section);
          return (
            <div key={section}>
              {!collapsed && (
                <div className="mb-1.5 mt-3 first:mt-0 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                  {section}
                </div>
              )}
              {collapsed && section !== 'Main' && (
                <div className="my-2 mx-3 border-t border-border/30" />
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || pathname.startsWith(item.href + '/');

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={`group/item relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                    }`}
                  >
                    {isActive && (
                      <div className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
                    )}
                    <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-primary' : ''}`} />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-border/50 p-3">
        <div className={`flex items-center gap-3 rounded-lg p-2 ${collapsed ? 'justify-center' : ''}`}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-purple-500 text-xs font-bold text-white">
            {initials}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="truncate text-sm font-medium">{user?.name}</div>
              <div className="truncate text-[11px] text-muted-foreground">{user?.email}</div>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={logout}
              title="Sign out"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
