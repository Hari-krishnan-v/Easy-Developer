import Link from 'next/link';
import { FileJson, Code2, Bug, Braces, ArrowRight, Wrench, Zap, FileText, Image as ImageIcon, Database } from 'lucide-react';

const tools = [
  {
    id: 'api-to-interface',
    name: 'API to Interface',
    description: 'Convert JSON responses and API payloads into typed interfaces for TypeScript, Python, Java, and Go.',
    icon: FileJson,
    color: 'text-orange-400',
    bg: 'bg-orange-500/10',
    gradient: 'from-orange-500/10 to-transparent',
  },
  {
    id: 'code-convert',
    name: 'Code Converter',
    description: 'Transform code between 10+ programming languages with syntax-aware conversion and formatting.',
    icon: Code2,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    gradient: 'from-cyan-500/10 to-transparent',
  },
  {
    id: 'error-debug',
    name: 'Error Debugger',
    description: 'Paste any error message and get root cause analysis, detailed explanations, and working fix suggestions.',
    icon: Bug,
    color: 'text-red-400',
    bg: 'bg-red-500/10',
    gradient: 'from-red-500/10 to-transparent',
  },
  {
    id: 'snippet',
    name: 'Snippet Generator',
    description: 'Describe what you need in plain English and get production-ready code snippets with explanations.',
    icon: Braces,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    gradient: 'from-purple-500/10 to-transparent',
  },
  {
    id: 'resume-builder',
    name: 'Resume Builder',
    description: 'Build ATS-optimized resumes with profession templates. Upload an existing resume, paste a job description, and get a 100% ATS-tailored version.',
    icon: FileText,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    gradient: 'from-blue-500/10 to-transparent',
  },
  {
    id: 'api-testing',
    name: 'API Testing',
    description: 'Full API testing suite — send requests like Postman, test rate limits, run load/stress tests, and scan for security vulnerabilities.',
    icon: Zap,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500/10 to-transparent',
  },
  {
    id: 'sql-studio',
    name: 'SQL Studio',
    description: 'NL→SQL, formatter, EXPLAIN analyzer, schema→ER diagram, migration diff, and a safe read-only query runner for Postgres, MySQL, SQLite, and MSSQL.',
    icon: Database,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    gradient: 'from-amber-500/10 to-transparent',
  },
  {
    id: 'image-studio',
    name: 'Image Studio',
    description: 'Enhance, compress, convert, and cut out images with AI. Plus favicon packs, palettes, EXIF tools, and batch mode.',
    icon: ImageIcon,
    color: 'text-pink-400',
    bg: 'bg-pink-500/10',
    gradient: 'from-pink-500/10 to-transparent',
  },
];

export default function ToolsPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Wrench className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">Developer Tools</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          AI-powered utilities to speed up your development workflow.
        </p>
      </div>

      {/* Tools grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.id}
              href={`/tools/${tool.id}`}
              className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 transition-all duration-300 hover:border-border hover:shadow-lg hover:shadow-primary/5"
            >
              {/* Gradient hover effect */}
              <div className={`absolute inset-0 bg-gradient-to-br ${tool.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />

              <div className="relative">
                <div className="flex items-start justify-between">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tool.bg} ${tool.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground/0 group-hover:text-muted-foreground transition-all group-hover:translate-x-0 -translate-x-2" />
                </div>
                <h3 className="mt-4 font-semibold">{tool.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tool.description}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
