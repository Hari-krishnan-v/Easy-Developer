'use client';

import {
  Sparkles,
  MessageSquare,
  FileText,
  FolderGit2,
  Shield,
  GraduationCap,
  Brain,
  Mic,
  Wrench,
  Activity,
  Settings,
  Terminal,
  Database,
  Cpu,
  Globe,
  Zap,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  Layers,
  Server,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

type Section = 'overview' | 'quickstart' | 'architecture' | 'services' | 'tools' | 'models' | 'api';

export default function GuidePage() {
  const [section, setSection] = useState<Section>('overview');

  const sections: { key: Section; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'quickstart', label: 'Quick Start' },
    { key: 'architecture', label: 'Architecture' },
    { key: 'services', label: 'Services' },
    { key: 'tools', label: 'Dev Tools' },
    { key: 'models', label: 'Models' },
    { key: 'api', label: 'API Reference' },
  ];

  return (
    <div className="flex gap-6 animate-fade-in-up">
      {/* Side navigation */}
      <nav className="hidden lg:block w-48 shrink-0 sticky top-0 self-start space-y-1">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-3 px-2">
          Documentation
        </h3>
        {sections.map((s) => (
          <button
            key={s.key}
            onClick={() => setSection(s.key)}
            className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              section === s.key
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {/* Content */}
      <div className="flex-1 min-w-0 max-w-3xl space-y-8">
        {/* Mobile tab selector */}
        <div className="flex gap-1 overflow-x-auto lg:hidden pb-2">
          {sections.map((s) => (
            <button
              key={s.key}
              onClick={() => setSection(s.key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                section === s.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {section === 'overview' && <OverviewSection />}
        {section === 'quickstart' && <QuickStartSection />}
        {section === 'architecture' && <ArchitectureSection />}
        {section === 'services' && <ServicesSection />}
        {section === 'tools' && <ToolsSection />}
        {section === 'models' && <ModelsSection />}
        {section === 'api' && <ApiSection />}
      </div>
    </div>
  );
}

/* ─── Overview ────────────────────────────────────────────── */

function OverviewSection() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Easy Developer</h1>
        </div>
        <p className="text-muted-foreground leading-relaxed">
          A fully self-hosted AI developer platform with a JARVIS-like voice assistant.
          The system runs entirely on local infrastructure with zero external API dependencies,
          using Ollama for local LLM inference.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FeatureCard
          icon={<MessageSquare className="h-5 w-5" />}
          title="AI Chat"
          description="Conversational AI assistant powered by local LLMs via Ollama with streaming responses"
          color="text-blue-500"
        />
        <FeatureCard
          icon={<FileText className="h-5 w-5" />}
          title="Documentation RAG"
          description="Crawl docs, embed with pgvector, and query with hybrid semantic + keyword search"
          color="text-emerald-500"
        />
        <FeatureCard
          icon={<FolderGit2 className="h-5 w-5" />}
          title="Repository Analysis"
          description="Upload repos for AST-based code smell detection, metrics, and architecture analysis"
          color="text-teal-500"
        />
        <FeatureCard
          icon={<Shield className="h-5 w-5" />}
          title="Security Scanner"
          description="OWASP Top 10 vulnerability scanning with regex, AST, and taint analysis"
          color="text-rose-500"
        />
        <FeatureCard
          icon={<Wrench className="h-5 w-5" />}
          title="Developer Tools"
          description="Code conversion, error debugging, snippet generation, and API-to-interface typing"
          color="text-orange-500"
        />
        <FeatureCard
          icon={<GraduationCap className="h-5 w-5" />}
          title="Model Training"
          description="Fine-tune local models with QLoRA, evaluate, and hot-deploy to Ollama"
          color="text-amber-500"
        />
        <FeatureCard
          icon={<Brain className="h-5 w-5" />}
          title="Personalization"
          description="AI memory and preferences for context-aware, personalized responses"
          color="text-purple-500"
        />
        <FeatureCard
          icon={<Mic className="h-5 w-5" />}
          title="Voice Assistant"
          description="JARVIS-like voice with Whisper STT and Piper TTS (Web Speech API fallback)"
          color="text-pink-500"
        />
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="font-semibold mb-3">Key Principles</h3>
        <div className="space-y-2">
          {[
            'Fully self-hosted — zero data leaves your machine',
            'Ollama-powered — supports any GGUF model',
            'Microservices architecture — scale what you need',
            'LLM-first with rule-based fallbacks — works even without GPU',
            'Turborepo monorepo — shared types, configs, and database',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
              <span className="text-muted-foreground">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Quick Start ─────────────────────────────────────────── */

function QuickStartSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quick Start Guide</h1>
        <p className="text-muted-foreground mt-1">Get Easy Developer running in under 5 minutes.</p>
      </div>

      <div className="space-y-4">
        <Step
          number={1}
          title="Prerequisites"
          content={
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Make sure you have the following installed:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Node.js 20+ and pnpm</li>
                <li>PostgreSQL 16 with pgvector extension</li>
                <li>Redis 7</li>
                <li>Ollama (for local LLM inference)</li>
              </ul>
            </div>
          }
        />

        <Step
          number={2}
          title="Install Dependencies"
          content={<CodeBlock code="pnpm install" />}
        />

        <Step
          number={3}
          title="Setup Database"
          content={
            <div className="space-y-2">
              <CodeBlock code={`# Create the database
createdb easy_developer

# Run migrations
pnpm db:migrate

# Generate Prisma client
pnpm db:generate`} />
            </div>
          }
        />

        <Step
          number={4}
          title="Configure Environment"
          content={
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Copy <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.example</code> to{' '}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">.env</code> and update:
              </p>
              <CodeBlock code={`DATABASE_URL=postgresql://user@localhost:5432/easy_developer
REDIS_HOST=localhost
REDIS_PORT=6379
OLLAMA_BASE_URL=http://localhost:11434
CODE_MODEL=qwen2.5-coder:1.5b
GENERAL_MODEL=qwen2.5-coder:1.5b
EMBEDDING_MODEL=bge-small-en-v1.5`} />
            </div>
          }
        />

        <Step
          number={5}
          title="Install & Pull an Ollama Model"
          content={
            <CodeBlock code={`# Install Ollama
brew install ollama

# Start Ollama
ollama serve

# Pull a code model (in another terminal)
ollama pull qwen2.5-coder:1.5b`} />
          }
        />

        <Step
          number={6}
          title="Start All Services"
          content={
            <div className="space-y-2">
              <CodeBlock code="pnpm dev" />
              <p className="text-sm text-muted-foreground">
                Or start services individually:
              </p>
              <CodeBlock code={`# Gateway (auth, routing)
cd apps/gateway && pnpm dev          # :4000

# AI Service (chat, tools, RAG)
cd services/ai-service && pnpm dev   # :4001

# Docs Service (crawling, embedding)
cd services/docs-service && pnpm dev # :4002

# Frontend
cd apps/web && pnpm dev              # :3000`} />
            </div>
          }
        />

        <Step
          number={7}
          title="Open the App"
          content={
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                Navigate to{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">http://localhost:3000</code>
              </p>
              <p>Register an account, then explore the dashboard, AI chat, tools, and more.</p>
            </div>
          }
        />
      </div>
    </div>
  );
}

/* ─── Architecture ────────────────────────────────────────── */

function ArchitectureSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Architecture</h1>
        <p className="text-muted-foreground mt-1">
          Turborepo monorepo with NestJS microservices and Next.js frontend.
        </p>
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-5 overflow-x-auto">
        <pre className="text-xs font-mono text-muted-foreground leading-relaxed whitespace-pre">{`
┌─────────────────────────────┐
│   Next.js 15 Frontend       │
│   shadcn/ui + Tailwind 4    │
│   :3000                     │
└──────────────┬──────────────┘
               │ HTTP / WebSocket
┌──────────────▼──────────────┐
│   NestJS API Gateway        │
│   Auth, Routing, Proxy      │
│   :4000                     │
└──────────────┬──────────────┘
               │
  ┌────────────┼────────────┐
  │            │            │
┌─▼──┐ ┌──────▼─────┐ ┌───▼────┐
│ AI │ │    Docs    │ │  Repo  │ ...
│4001│ │    4002    │ │  4003  │
└─┬──┘ └──────┬─────┘ └───┬───┘
  │           │           │
┌─▼───────────▼───────────▼───┐
│     Shared Infrastructure   │
│  Ollama │ PostgreSQL │ Redis│
│  :11434 │ :5432      │:6379 │
└─────────────────────────────┘`}
        </pre>
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="font-semibold mb-3">Tech Stack</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <StackItem icon={<Globe className="h-4 w-4" />} label="Frontend" value="Next.js 15, React 19, shadcn/ui, Tailwind 4, TanStack Query" />
          <StackItem icon={<Server className="h-4 w-4" />} label="Backend" value="NestJS 11 microservices, Prisma ORM" />
          <StackItem icon={<Database className="h-4 w-4" />} label="Database" value="PostgreSQL 16 + pgvector, Redis 7" />
          <StackItem icon={<Cpu className="h-4 w-4" />} label="AI" value="Ollama (GGUF models), tree-sitter (AST)" />
          <StackItem icon={<Layers className="h-4 w-4" />} label="Monorepo" value="Turborepo, pnpm workspaces" />
          <StackItem icon={<Zap className="h-4 w-4" />} label="Queue" value="BullMQ for background jobs" />
        </div>
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="font-semibold mb-3">Folder Structure</h3>
        <pre className="text-xs font-mono text-muted-foreground leading-relaxed">{`easy-developer/
├── apps/
│   ├── web/                    # Next.js frontend
│   └── gateway/                # NestJS API gateway
├── services/
│   ├── ai-service/             # LLM orchestration + tools
│   ├── docs-service/           # Doc crawling + RAG
│   ├── repo-service/           # Repo analysis
│   ├── security-service/       # Security scanning
│   ├── report-service/         # PDF generation
│   ├── personalization-service/# User memory
│   ├── voice-service/          # STT/TTS
│   └── training-service/       # Fine-tuning
├── packages/
│   ├── db/                     # Prisma schema
│   ├── shared-types/           # TypeScript types
│   ├── tsconfig/               # Shared configs
│   └── eslint-config/          # Shared linting
└── infrastructure/
    └── scripts/                # Setup scripts`}
        </pre>
      </div>
    </div>
  );
}

/* ─── Services ────────────────────────────────────────────── */

function ServicesSection() {
  const services = [
    { name: 'Gateway', port: 4000, icon: Server, color: 'text-gray-500', desc: 'JWT authentication, request routing, WebSocket proxy. Entry point for all frontend requests.', endpoints: ['POST /auth/register', 'POST /auth/login', 'POST /auth/refresh', 'GET /auth/me'] },
    { name: 'AI Service', port: 4001, icon: Cpu, color: 'text-blue-500', desc: 'LLM orchestration via Ollama. Chat with streaming, developer tools, and RAG integration.', endpoints: ['POST /conversations/:id/messages (SSE)', 'POST /tools/api-to-interface', 'POST /tools/code-convert', 'POST /tools/error-debug', 'POST /tools/snippet-generate', 'POST /tools/resume/*', 'POST /tools/api-test/*', 'POST /tools/sql-studio/*', 'POST /tools/image-studio/*', 'GET /llm/models', 'GET /llm/status'] },
    { name: 'Docs Service', port: 4002, icon: FileText, color: 'text-emerald-500', desc: 'Documentation crawling (Cheerio/Playwright), chunking, embedding via pgvector, and hybrid search.', endpoints: ['POST /sources', 'GET /sources', 'POST /sources/:id/crawl', 'GET /chunks/search'] },
    { name: 'Repo Service', port: 4003, icon: FolderGit2, color: 'text-teal-500', desc: 'Repository upload (ZIP), AST parsing with tree-sitter, code smell detection, complexity metrics.', endpoints: ['POST /repos', 'GET /repos', 'GET /repos/:id', 'GET /repos/:id/smells', 'GET /repos/:id/metrics'] },
    { name: 'Security Service', port: 4004, icon: Shield, color: 'text-rose-500', desc: 'OWASP-based scanning: regex patterns, AST taint analysis, dependency audit, secrets detection.', endpoints: ['POST /scans', 'GET /scans/:id', 'GET /scans/:id/findings'] },
    { name: 'Report Service', port: 4005, icon: FileText, color: 'text-violet-500', desc: 'PDF report generation for code analysis and security scans using PDFKit.', endpoints: ['POST /reports', 'GET /reports/:id', 'GET /reports/:id/download'] },
    { name: 'Personalization', port: 4006, icon: Brain, color: 'text-purple-500', desc: 'User preferences (key-value), AI memory entries with vector embeddings for context-aware responses.', endpoints: ['GET /preferences', 'PUT /preferences', 'GET /memory', 'POST /memory', 'DELETE /memory/:id'] },
    { name: 'Voice Service', port: 4007, icon: Mic, color: 'text-pink-500', desc: 'Voice assistant with Whisper STT, Piper TTS, and Web Speech API fallback. WebSocket for real-time.', endpoints: ['GET /voice/status', 'POST /voice/chat', 'POST /voice/transcribe', 'GET /voice/voices', 'WS /voice (socket.io)'] },
    { name: 'Training Service', port: 4008, icon: GraduationCap, color: 'text-amber-500', desc: 'QLoRA fine-tuning pipeline: create jobs, monitor progress, evaluate, and deploy to Ollama.', endpoints: ['POST /training/jobs', 'GET /training/jobs', 'GET /training/jobs/:id', 'POST /training/jobs/:id/deploy'] },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Services</h1>
        <p className="text-muted-foreground mt-1">All backend microservices and their endpoints.</p>
      </div>

      <div className="space-y-4">
        {services.map((svc) => {
          const Icon = svc.icon;
          return (
            <div key={svc.name} className="rounded-xl border border-border/50 bg-card p-5">
              <div className="flex items-center gap-3 mb-2">
                <Icon className={`h-5 w-5 ${svc.color}`} />
                <h3 className="font-semibold">{svc.name}</h3>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                  :{svc.port}
                </span>
              </div>
              <p className="text-sm text-muted-foreground mb-3">{svc.desc}</p>
              <div className="space-y-1">
                {svc.endpoints.map((ep) => (
                  <div key={ep} className="flex items-center gap-2 text-xs font-mono">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      ep.startsWith('GET') ? 'bg-blue-500/10 text-blue-500' :
                      ep.startsWith('POST') ? 'bg-green-500/10 text-green-500' :
                      ep.startsWith('PUT') ? 'bg-amber-500/10 text-amber-500' :
                      ep.startsWith('DELETE') ? 'bg-red-500/10 text-red-500' :
                      'bg-purple-500/10 text-purple-500'
                    }`}>
                      {ep.split(' ')[0]}
                    </span>
                    <span className="text-muted-foreground">/api{ep.substring(ep.indexOf(' '))}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Tools ───────────────────────────────────────────────── */

function ToolsSection() {
  const tools = [
    {
      name: 'API to Interface',
      path: '/tools/api-to-interface',
      desc: 'Paste a JSON API response and get TypeScript interfaces generated automatically. LLM-powered with recursive JSON walker fallback.',
    },
    {
      name: 'Code Converter',
      path: '/tools/code-convert',
      desc: 'Convert code between languages (JS/TS ↔ Python, and more). LLM generates idiomatic output with syntax-level transform fallback.',
    },
    {
      name: 'Error Debugger',
      path: '/tools/error-debug',
      desc: 'Paste an error message and stack trace. The AI analyzes root cause and suggests fixes with code examples.',
    },
    {
      name: 'Snippet Generator',
      path: '/tools/snippet',
      desc: 'Describe what you need in plain English and get production-ready code with comments and best practices.',
    },
    {
      name: 'Resume Builder',
      path: '/tools/resume-builder',
      desc: 'ATS-optimized resume builder with profession templates. Upload a resume, paste a job description, and export tailored versions as TXT, DOCX, or HTML/PDF.',
    },
    {
      name: 'API Testing',
      path: '/tools/api-testing',
      desc: 'Postman-style request builder plus rate-limit, load/stress, and security vulnerability scans — all self-hosted.',
    },
    {
      name: 'SQL Studio',
      path: '/tools/sql-studio',
      desc: 'Self-hosted SQL workbench: NL→SQL, formatter, EXPLAIN analyzer, schema→ER diagram (Mermaid), migration diff, SQL→ORM code (Prisma/Drizzle/SQLAlchemy/sqlx), and a safe read-only query runner for Postgres, MySQL, SQLite, and MSSQL. Only SELECT statements are allowed; queries run inside a read-only transaction with a row cap and timeout.',
    },
    {
      name: 'Image Studio',
      path: '/tools/image-studio',
      desc: 'Self-hosted image toolkit powered by sharp + a local ONNX model. Enhance (Lanczos3 upscale, sharpen, denoise), compress, convert (PNG/JPG/WebP/AVIF/TIFF/GIF), background removal (cutout), smart social crops, favicon/app-icon pack, palette extraction, EXIF viewer/stripper, batch mode, and base64 data-URL converter.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Developer Tools</h1>
        <p className="text-muted-foreground mt-1">
          Each tool uses LLM-first approach with rule-based fallbacks.
        </p>
      </div>

      <div className="space-y-3">
        {tools.map((tool) => (
          <div key={tool.name} className="rounded-xl border border-border/50 bg-card p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">{tool.name}</h3>
              <span className="text-xs font-mono text-muted-foreground">{tool.path}</span>
            </div>
            <p className="text-sm text-muted-foreground">{tool.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Models ──────────────────────────────────────────────── */

function ModelsSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Model Configuration</h1>
        <p className="text-muted-foreground mt-1">Hardware tiers and recommended models.</p>
      </div>

      {[
        {
          tier: 'Tier 1 — Minimum',
          specs: '16 GB RAM, no GPU',
          models: [
            { role: 'Code', model: 'qwen2.5-coder:1.5b', size: '~1 GB' },
            { role: 'Embedding', model: 'bge-small-en-v1.5', size: '~130 MB' },
            { role: 'STT', model: 'whisper-small', size: '~460 MB' },
            { role: 'TTS', model: 'piper-en_US-amy-medium', size: '~75 MB' },
          ],
        },
        {
          tier: 'Tier 2 — Recommended',
          specs: '32 GB+ RAM, 8+ GB VRAM',
          models: [
            { role: 'Code', model: 'deepseek-coder-v2 (16B)', size: '~12 GB' },
            { role: 'General', model: 'mistral-nemo (12B)', size: '~8.5 GB' },
            { role: 'Embedding', model: 'bge-large-en-v1.5', size: '~1.3 GB' },
            { role: 'STT', model: 'whisper-medium', size: '~1.5 GB' },
          ],
        },
        {
          tier: 'Tier 3 — Power',
          specs: '64 GB+ RAM, 24+ GB VRAM',
          models: [
            { role: 'Primary', model: 'llama-3.1-70b', size: '~40 GB' },
            { role: 'Code', model: 'qwen2.5-coder-32b', size: '~23 GB' },
            { role: 'Embedding', model: 'instructor-xl', size: '~4.5 GB' },
            { role: 'STT', model: 'whisper-large-v3', size: '~3 GB' },
          ],
        },
      ].map((tier) => (
        <div key={tier.tier} className="rounded-xl border border-border/50 bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">{tier.tier}</h3>
            <span className="text-xs text-muted-foreground">{tier.specs}</span>
          </div>
          <div className="space-y-2">
            {tier.models.map((m) => (
              <div key={m.role} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground w-20 text-center">
                    {m.role}
                  </span>
                  <span className="font-mono text-xs">{m.model}</span>
                </div>
                <span className="text-xs text-muted-foreground">{m.size}</span>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="font-semibold mb-2">Changing Models</h3>
        <p className="text-sm text-muted-foreground mb-3">
          Update your <code className="rounded bg-muted px-1 py-0.5 text-xs">.env</code> file:
        </p>
        <CodeBlock code={`CODE_MODEL=qwen2.5-coder:1.5b
GENERAL_MODEL=qwen2.5-coder:1.5b
EMBEDDING_MODEL=bge-small-en-v1.5`} />
        <p className="text-xs text-muted-foreground mt-2">
          Then pull the model: <code className="rounded bg-muted px-1 py-0.5 text-xs">ollama pull model-name</code>
        </p>
      </div>
    </div>
  );
}

/* ─── API Reference ───────────────────────────────────────── */

function ApiSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">API Reference</h1>
        <p className="text-muted-foreground mt-1">All APIs use the global prefix <code className="rounded bg-muted px-1 py-0.5 text-xs">/api</code> and return:</p>
      </div>

      <CodeBlock code={`{
  "success": true,
  "message": "Success",
  "data": { ... }
}`} />

      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="font-semibold mb-3">Authentication</h3>
        <p className="text-sm text-muted-foreground mb-3">
          All protected routes require a JWT token and user ID:
        </p>
        <CodeBlock code={`Authorization: Bearer {token}
x-user-id: {userId}`} />
      </div>

      <div className="rounded-xl border border-border/50 bg-card p-5">
        <h3 className="font-semibold mb-3">Service Ports</h3>
        <div className="space-y-1.5">
          {[
            { name: 'Frontend', port: 3000 },
            { name: 'Gateway', port: 4000 },
            { name: 'AI Service', port: 4001 },
            { name: 'Docs Service', port: 4002 },
            { name: 'Repo Service', port: 4003 },
            { name: 'Security Service', port: 4004 },
            { name: 'Report Service', port: 4005 },
            { name: 'Personalization', port: 4006 },
            { name: 'Voice Service', port: 4007 },
            { name: 'Training Service', port: 4008 },
          ].map((s) => (
            <div key={s.name} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{s.name}</span>
              <span className="font-mono text-xs text-primary">localhost:{s.port}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Shared Components ───────────────────────────────────── */

function FeatureCard({ icon, title, description, color }: { icon: React.ReactNode; title: string; description: string; color: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 hover:border-border transition-colors">
      <div className={`mb-2 ${color}`}>{icon}</div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{description}</p>
    </div>
  );
}

function Step({ number, title, content }: { number: number; title: string; content: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {number}
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <h3 className="font-semibold mb-2">{title}</h3>
        {content}
      </div>
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="group relative rounded-lg bg-zinc-950 border border-border/50 overflow-hidden">
      <button
        onClick={handleCopy}
        className="absolute right-2 top-2 rounded-md p-1.5 text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-800 hover:text-zinc-300 transition-all"
        title="Copy"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
      <pre className="p-4 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">
        {code}
      </pre>
    </div>
  );
}

function StackItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="rounded-md bg-muted p-1.5 text-muted-foreground">{icon}</div>
      <div>
        <span className="text-xs font-medium">{label}</span>
        <p className="text-xs text-muted-foreground">{value}</p>
      </div>
    </div>
  );
}
