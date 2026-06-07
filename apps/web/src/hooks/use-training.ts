'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { trainingClient } from '@/lib/api-client';

export interface TrainingJob {
  id: string;
  userId: string;
  baseModel: string;
  status: string;
  epochs: number;
  learningRate: number;
  loraRank: number;
  loraAlpha: number;
  progress?: number;
  outputModel?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
}

export function useTrainingJobs() {
  return useQuery<TrainingJob[]>({
    queryKey: ['training-jobs'],
    queryFn: async () => {
      const { data } = await trainingClient.get('/training/jobs');
      return data.data || data;
    },
  });
}

export function useTrainingJob(id: string) {
  return useQuery<TrainingJob>({
    queryKey: ['training-jobs', id],
    queryFn: async () => {
      const { data } = await trainingClient.get(`/training/jobs/${id}`);
      return data.data || data;
    },
    enabled: !!id,
    refetchInterval: (query) => {
      const job = query.state.data;
      return job?.status === 'running' || job?.status === 'pending' ? 3000 : false;
    },
  });
}

export function useCreateTrainingJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      baseModel: string;
      epochs?: number;
      learningRate?: number;
      loraRank?: number;
      loraAlpha?: number;
    }) => {
      const { data } = await trainingClient.post('/training/jobs', params);
      return data.data || data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['training-jobs'] }),
  });
}

export function useDeployModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (jobId: string) => {
      const { data } = await trainingClient.post(`/training/jobs/${jobId}/deploy`);
      return data.data || data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['training-jobs'] }),
  });
}
