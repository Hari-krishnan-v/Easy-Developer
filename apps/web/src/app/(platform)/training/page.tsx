'use client';

import { useState } from 'react';
import { useTrainingJobs, useCreateTrainingJob, useDeployModel } from '@/hooks/use-training';
import {
  GraduationCap,
  Plus,
  Loader2,
  Rocket,
  Clock,
  CheckCircle2,
  XCircle,
  PlayCircle,
  Settings2,
} from 'lucide-react';
import { toast } from 'sonner';

export default function TrainingPage() {
  const { data: jobs, isLoading } = useTrainingJobs();
  const createJob = useCreateTrainingJob();
  const deployModel = useDeployModel();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    baseModel: 'qwen2.5-coder:1.5b',
    epochs: 3,
    learningRate: 0.0002,
    loraRank: 16,
    loraAlpha: 32,
  });

  const handleCreate = async () => {
    try {
      await createJob.mutateAsync(form);
      toast.success('Training job created');
      setShowForm(false);
    } catch {
      toast.error('Failed to create training job');
    }
  };

  const handleDeploy = async (jobId: string) => {
    try {
      await deployModel.mutateAsync(jobId);
      toast.success('Model deployed successfully');
    } catch {
      toast.error('Failed to deploy model');
    }
  };

  const statusConfig: Record<string, { icon: typeof Clock; color: string }> = {
    pending: { icon: Clock, color: 'text-muted-foreground bg-muted' },
    running: { icon: PlayCircle, color: 'text-yellow-500 bg-yellow-500/10' },
    completed: { icon: CheckCircle2, color: 'text-green-500 bg-green-500/10' },
    failed: { icon: XCircle, color: 'text-red-500 bg-red-500/10' },
    deployed: { icon: Rocket, color: 'text-primary bg-primary/10' },
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Model Training</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Fine-tune local models with QLoRA for your specific use cases
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Training Job
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-border/50 bg-card p-6 space-y-4 animate-fade-in-up">
          <h3 className="font-semibold flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-primary" />
            Training Configuration
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Base Model</label>
              <input
                value={form.baseModel}
                onChange={(e) => setForm({ ...form, baseModel: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Epochs</label>
              <input
                type="number"
                value={form.epochs}
                onChange={(e) => setForm({ ...form, epochs: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Learning Rate</label>
              <input
                type="number"
                step="0.0001"
                value={form.learningRate}
                onChange={(e) => setForm({ ...form, learningRate: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">LoRA Rank</label>
              <input
                type="number"
                value={form.loraRank}
                onChange={(e) => setForm({ ...form, loraRank: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">LoRA Alpha</label>
              <input
                type="number"
                value={form.loraAlpha}
                onChange={(e) => setForm({ ...form, loraAlpha: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>
          <button
            onClick={handleCreate}
            disabled={createJob.isPending}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {createJob.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GraduationCap className="h-4 w-4" />}
            Start Training
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-border/50 bg-card skeleton" />
          ))}
        </div>
      ) : !jobs?.length ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/50 bg-card/50 py-16">
          <GraduationCap className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">No training jobs yet</p>
          <button onClick={() => setShowForm(true)} className="mt-3 text-sm text-primary hover:underline">
            Create your first training job
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const status = statusConfig[job.status] || statusConfig.pending;
            const StatusIcon = status.icon;
            return (
              <div key={job.id} className="rounded-xl border border-border/50 bg-card p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`rounded-lg p-2 ${status.color}`}>
                      <StatusIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{job.baseModel}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Epochs: {job.epochs} &middot; LR: {job.learningRate} &middot; Rank: {job.loraRank} &middot; Alpha: {job.loraAlpha}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${status.color}`}>
                      {job.status}
                    </span>
                    {job.status === 'completed' && (
                      <button
                        onClick={() => handleDeploy(job.id)}
                        disabled={deployModel.isPending}
                        className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        Deploy
                      </button>
                    )}
                  </div>
                </div>
                {job.progress != null && job.status === 'running' && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Progress</span>
                      <span>{job.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                  </div>
                )}
                {job.error && (
                  <p className="mt-2 text-xs text-red-500">{job.error}</p>
                )}
                <div className="mt-3 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {new Date(job.createdAt).toLocaleString()}
                  {job.outputModel && (
                    <span className="ml-3 font-mono text-primary">&rarr; {job.outputModel}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
