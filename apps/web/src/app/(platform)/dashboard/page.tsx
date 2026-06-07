'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useDashboardStats } from '@/hooks/use-dashboard';
import {
  MessageSquare,
  FileText,
  Layers,
  Database,
  ArrowRight,
  Sparkles,
  Code2,
  Bug,
  FileJson,
  Braces,
  Globe,
  Activity,
  TrendingUp,
  Clock,
  Plus,
  FolderGit2,
  Shield,
  GraduationCap,
  Brain,
  Mic,
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const { user } = useAuth();
  const { isLoading, stats, recentConversations, recentSources } = useDashboardStats();
  const router = useRouter();

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const statCards = [
    {
      label: 'Conversations',
      value: stats.totalConversations,
      icon: MessageSquare,
      color: 'from-blue-500/20 to-blue-600/5',
      iconColor: 'text-blue-400',
      href: '/chat',
    },
    {
      label: 'Doc Sources',
      value: stats.totalSources,
      icon: FileText,
      color: 'from-emerald-500/20 to-emerald-600/5',
      iconColor: 'text-emerald-400',
      href: '/docs',
    },
    {
      label: 'Pages Crawled',
      value: stats.totalPages,
      icon: Globe,
      color: 'from-violet-500/20 to-violet-600/5',
      iconColor: 'text-violet-400',
      href: '/docs',
    },
    {
      label: 'Knowledge Chunks',
      value: stats.totalChunks,
      icon: Database,
      color: 'from-amber-500/20 to-amber-600/5',
      iconColor: 'text-amber-400',
      href: '/docs',
    },
  ];

  const quickActions = [
    { label: 'New Chat', description: 'Start an AI conversation', icon: MessageSquare, href: '/chat', color: 'text-blue-400' },
    { label: 'Crawl Docs', description: 'Add documentation source', icon: FileText, href: '/docs', color: 'text-emerald-400' },
    { label: 'Analyze Repo', description: 'Upload & analyze code', icon: FolderGit2, href: '/repos', color: 'text-teal-400' },
    { label: 'Security Scan', description: 'OWASP vulnerability scan', icon: Shield, href: '/security', color: 'text-rose-400' },
    { label: 'Train Model', description: 'Fine-tune with QLoRA', icon: GraduationCap, href: '/training', color: 'text-amber-400' },
    { label: 'API to Interface', description: 'Convert JSON to types', icon: FileJson, href: '/tools/api-to-interface', color: 'text-orange-400' },
    { label: 'Convert Code', description: 'Transform between languages', icon: Code2, href: '/tools/code-convert', color: 'text-cyan-400' },
    { label: 'Debug Error', description: 'Analyze and fix errors', icon: Bug, href: '/tools/error-debug', color: 'text-red-400' },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome section */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/5 via-card to-card p-8">
        <div className="absolute right-0 top-0 h-64 w-64 translate-x-16 -translate-y-16 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute left-1/2 bottom-0 h-32 w-32 rounded-full bg-purple-500/5 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Clock className="h-3.5 w-3.5" />
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {greeting()}, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s an overview of your development workspace.
          </p>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group relative overflow-hidden rounded-xl border border-border/50 bg-card p-5 transition-all duration-300 hover:border-border hover:shadow-lg hover:shadow-primary/5 animate-fade-in-up"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-100 transition-opacity`} />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-accent ${card.iconColor}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground/0 group-hover:text-muted-foreground transition-all group-hover:translate-x-0 -translate-x-2" />
                </div>
                <div className="mt-4">
                  {isLoading ? (
                    <div className="skeleton h-8 w-16" />
                  ) : (
                    <div className="text-2xl font-bold tracking-tight animate-count-up">{card.value}</div>
                  )}
                  <div className="mt-0.5 text-xs text-muted-foreground">{card.label}</div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Quick actions */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Quick Actions</h2>
            <Sparkles className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="space-y-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.label}
                  href={action.href}
                  className="group flex items-center gap-3 rounded-xl border border-border/50 bg-card p-3 transition-all duration-200 hover:border-border hover:bg-accent/50"
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent ${action.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium group-hover:text-foreground transition-colors">{action.label}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{action.description}</div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/0 group-hover:text-muted-foreground transition-all" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Recent conversations */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Recent Chats</h2>
            <Link href="/chat" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <div className="space-y-2">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-16 w-full" />
              ))
            ) : recentConversations.length === 0 ? (
              <EmptyCard
                message="No conversations yet"
                action="Start Chat"
                href="/chat"
              />
            ) : (
              recentConversations.map((conv: any) => (
                <button
                  key={conv.id}
                  onClick={() => router.push(`/chat/${conv.id}`)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-border/50 bg-card p-3 text-left transition-all duration-200 hover:border-border hover:bg-accent/50"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{conv.title}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {conv.messageCount || 0} messages
                      {conv.lastMessageAt && (
                        <> &middot; {formatRelativeTime(conv.lastMessageAt)}</>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Recent docs */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Doc Sources</h2>
            <Link href="/docs" className="text-xs text-primary hover:underline">View all</Link>
          </div>
          <div className="space-y-2">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-16 w-full" />
              ))
            ) : recentSources.length === 0 ? (
              <EmptyCard
                message="No documentation sources"
                action="Add Source"
                href="/docs"
              />
            ) : (
              recentSources.map((source: any) => (
                <Link
                  key={source.id}
                  href={`/docs/${source.id}`}
                  className="group flex items-center gap-3 rounded-xl border border-border/50 bg-card p-3 transition-all duration-200 hover:border-border hover:bg-accent/50"
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    source.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400' :
                    source.status === 'crawling' ? 'bg-amber-500/10 text-amber-400' :
                    source.status === 'failed' ? 'bg-red-500/10 text-red-400' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{source.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {source.pageCount} pages &middot; {source.chunkCount} chunks
                    </div>
                  </div>
                  <StatusBadge status={source.status} />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Platform capabilities */}
      <div className="rounded-2xl border border-border/50 bg-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Platform Capabilities</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <CapabilityCard
            icon={<MessageSquare className="h-5 w-5" />}
            title="AI Assistant"
            description="Chat with local LLMs via Ollama. Context-aware code assistance."
            color="text-blue-400"
          />
          <CapabilityCard
            icon={<Globe className="h-5 w-5" />}
            title="Doc Crawler & RAG"
            description="Crawl docs, embed content, and query with hybrid search."
            color="text-emerald-400"
          />
          <CapabilityCard
            icon={<FolderGit2 className="h-5 w-5" />}
            title="Repo Analyzer"
            description="Upload repos for AST analysis, code smells, and metrics."
            color="text-teal-400"
          />
          <CapabilityCard
            icon={<Shield className="h-5 w-5" />}
            title="Security Scanner"
            description="OWASP-based scanning with regex, AST, and taint analysis."
            color="text-rose-400"
          />
          <CapabilityCard
            icon={<Code2 className="h-5 w-5" />}
            title="Dev Tools"
            description="Code conversion, error debugging, snippet generation, API typing."
            color="text-orange-400"
          />
          <CapabilityCard
            icon={<GraduationCap className="h-5 w-5" />}
            title="Model Training"
            description="Fine-tune local models with QLoRA and auto-deploy."
            color="text-amber-400"
          />
          <CapabilityCard
            icon={<Brain className="h-5 w-5" />}
            title="Personalization"
            description="AI memory and preferences for personalized responses."
            color="text-purple-400"
          />
          <CapabilityCard
            icon={<Mic className="h-5 w-5" />}
            title="Voice Assistant"
            description="JARVIS-like voice with Whisper STT and Piper TTS."
            color="text-pink-400"
          />
        </div>
      </div>
    </div>
  );
}

/* ─── Sub-components ─────────────────────────────────────────── */

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    completed: 'bg-emerald-500/10 text-emerald-400',
    crawling: 'bg-amber-500/10 text-amber-400',
    failed: 'bg-red-500/10 text-red-400',
    pending: 'bg-muted text-muted-foreground',
  };
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${styles[status] || styles.pending}`}>
      {status}
    </span>
  );
}

function EmptyCard({ message, action, href }: { message: string; action: string; href: string }) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/50 p-6 text-center transition-colors hover:border-primary/30 hover:bg-accent/30"
    >
      <Plus className="h-5 w-5 text-muted-foreground" />
      <span className="text-xs text-muted-foreground">{message}</span>
      <span className="text-xs font-medium text-primary">{action}</span>
    </Link>
  );
}

function CapabilityCard({ icon, title, description, color }: { icon: React.ReactNode; title: string; description: string; color: string }) {
  return (
    <div className="rounded-xl bg-accent/30 p-4 transition-colors hover:bg-accent/50">
      <div className={`mb-2 ${color}`}>{icon}</div>
      <div className="text-sm font-medium">{title}</div>
      <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{description}</div>
    </div>
  );
}

function formatRelativeTime(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
}
