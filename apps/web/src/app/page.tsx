import Link from 'next/link';
import {
  MessageSquare,
  FileText,
  Code2,
  Bug,
  Globe,
  Sparkles,
  ArrowRight,
  Zap,
  Shield,
  Cpu,
  BookOpen,
} from 'lucide-react';

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background noise">
      {/* Gradient orbs */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[120px] animate-glow" />
        <div className="absolute -bottom-40 -left-40 h-[400px] w-[400px] rounded-full bg-purple-500/10 blur-[100px] animate-glow" style={{ animationDelay: '1.5s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[300px] w-[300px] rounded-full bg-blue-500/5 blur-[80px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Easy Developer</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/guide"
            className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Docs
          </Link>
          <Link
            href="/login"
            className="rounded-lg px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90 hover:shadow-primary/40 transition-all"
          >
            Get Started
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 flex flex-col items-center px-8 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/50 bg-card/50 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur-sm mb-6 animate-fade-in-down">
          <Zap className="h-3 w-3 text-primary" />
          Self-hosted &middot; Open Source &middot; Privacy First
        </div>

        <h1 className="max-w-3xl text-5xl font-bold leading-[1.1] tracking-tight sm:text-6xl lg:text-7xl animate-fade-in-up">
          Your AI-powered{' '}
          <span className="gradient-text">developer</span>{' '}
          platform
        </h1>

        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          Chat with local LLMs, crawl documentation, analyze SEO, convert code, debug errors
          &mdash; all from a single beautiful interface. No data leaves your machine.
        </p>

        <div className="mt-10 flex items-center gap-4 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
          <Link
            href="/register"
            className="group flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:bg-primary/90 transition-all"
          >
            Get Started Free
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-border/50 bg-card/50 px-6 py-3 text-sm font-medium backdrop-blur-sm hover:bg-accent transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/guide"
            className="flex items-center gap-2 rounded-xl border border-border/50 bg-card/50 px-6 py-3 text-sm font-medium backdrop-blur-sm hover:bg-accent transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            View Docs
          </Link>
        </div>
      </section>

      {/* Features grid */}
      <section className="relative z-10 mx-auto max-w-5xl px-8 pb-24">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard
            icon={<MessageSquare className="h-5 w-5" />}
            title="AI Chat"
            description="Chat with local LLMs via Ollama. Context-aware conversations with streaming responses."
            color="text-blue-400"
            bg="bg-blue-500/10"
            delay="0"
          />
          <FeatureCard
            icon={<Globe className="h-5 w-5" />}
            title="Doc Crawler"
            description="Crawl any documentation site. Automatic chunking, embedding, and RAG-ready storage."
            color="text-emerald-400"
            bg="bg-emerald-500/10"
            delay="0.05"
          />
          <FeatureCard
            icon={<Sparkles className="h-5 w-5" />}
            title="SEO Analysis"
            description="11-criteria scoring, keyword extraction, PDF reports, and actionable fix suggestions."
            color="text-violet-400"
            bg="bg-violet-500/10"
            delay="0.1"
          />
          <FeatureCard
            icon={<Code2 className="h-5 w-5" />}
            title="Code Tools"
            description="Convert code between languages, generate typed interfaces from JSON, and create snippets."
            color="text-orange-400"
            bg="bg-orange-500/10"
            delay="0.15"
          />
          <FeatureCard
            icon={<Bug className="h-5 w-5" />}
            title="Error Debugger"
            description="Paste any error and get root cause analysis, explanations, and working fix suggestions."
            color="text-red-400"
            bg="bg-red-500/10"
            delay="0.2"
          />
          <FeatureCard
            icon={<Shield className="h-5 w-5" />}
            title="100% Private"
            description="Everything runs locally. Your code, conversations, and data never leave your machine."
            color="text-cyan-400"
            bg="bg-cyan-500/10"
            delay="0.25"
          />
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative z-10 border-t border-border/30 py-16 text-center">
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Cpu className="h-4 w-4" />
          Powered by Ollama &middot; Built with Next.js &middot; NestJS Microservices
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  color,
  bg,
  delay,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
  bg: string;
  delay: string;
}) {
  return (
    <div
      className="group rounded-2xl border border-border/30 bg-card/50 p-6 backdrop-blur-sm transition-all duration-300 hover:border-border/60 hover:bg-card animate-fade-in-up"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${bg} ${color}`}>
        {icon}
      </div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}
