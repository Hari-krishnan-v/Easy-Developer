'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRepos, useUploadRepo } from '@/hooks/use-repos';
import {
  FolderGit2,
  Upload,
  FileCode2,
  Bug,
  Clock,
  ArrowRight,
  Plus,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ReposPage() {
  const { data: repos, isLoading } = useRepos();
  const uploadMutation = useUploadRepo();
  const [showUpload, setShowUpload] = useState(false);
  const [name, setName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleUpload = async () => {
    if (!name.trim() || !selectedFile) {
      toast.error('Please provide a name and select a ZIP file');
      return;
    }
    try {
      await uploadMutation.mutateAsync({ name, file: selectedFile });
      toast.success('Repository uploaded and analysis started');
      setShowUpload(false);
      setName('');
      setSelectedFile(null);
    } catch {
      toast.error('Failed to upload repository');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Repository Analysis</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload repositories for code analysis, smell detection, and metrics
          </p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Upload Repository
        </button>
      </div>

      {showUpload && (
        <div className="rounded-xl border border-border/50 bg-card p-6 animate-fade-in-up space-y-4">
          <h3 className="font-semibold">Upload ZIP Repository</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Repository Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="my-project"
                className="mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/25"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">ZIP File</label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".zip"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-2 rounded-lg border border-border/50 bg-background px-3 py-2 text-sm text-muted-foreground hover:bg-accent transition-colors"
                >
                  <Upload className="h-4 w-4" />
                  {selectedFile ? selectedFile.name : 'Choose file...'}
                </button>
              </div>
            </div>
          </div>
          <button
            onClick={handleUpload}
            disabled={uploadMutation.isPending}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {uploadMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Analyze Repository
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-xl border border-border/50 bg-card skeleton" />
          ))}
        </div>
      ) : !repos?.length ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/50 bg-card/50 py-16">
          <FolderGit2 className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">No repositories analyzed yet</p>
          <button
            onClick={() => setShowUpload(true)}
            className="mt-3 text-sm text-primary hover:underline"
          >
            Upload your first repository
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {repos.map((repo) => (
            <Link
              key={repo.id}
              href={`/repos/${repo.id}`}
              className="group rounded-xl border border-border/50 bg-card p-5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
                    <FolderGit2 className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <h3 className="font-semibold group-hover:text-primary transition-colors">
                      {repo.name}
                    </h3>
                    {repo.language && (
                      <span className="text-xs text-muted-foreground">{repo.language}</span>
                    )}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground/0 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
              </div>

              <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <FileCode2 className="h-3.5 w-3.5" />
                  {repo._count?.files || repo.totalFiles || 0} files
                </span>
                <span className="flex items-center gap-1">
                  <Bug className="h-3.5 w-3.5" />
                  {repo._count?.codeSmells || 0} smells
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  repo.status === 'completed'
                    ? 'bg-green-500/10 text-green-500'
                    : repo.status === 'processing'
                    ? 'bg-yellow-500/10 text-yellow-500'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {repo.status}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {new Date(repo.createdAt).toLocaleDateString()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
