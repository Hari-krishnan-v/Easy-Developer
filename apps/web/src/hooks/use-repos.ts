'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { repoClient } from '@/lib/api-client';

export interface Repository {
  id: string;
  name: string;
  userId: string;
  status: string;
  language?: string;
  totalFiles?: number;
  totalLines?: number;
  createdAt: string;
  _count?: { files: number; codeSmells: number };
}

export interface CodeSmell {
  id: string;
  repoId: string;
  type: string;
  severity: string;
  message: string;
  file: string;
  line?: number;
}

export interface RepoMetric {
  id: string;
  repoId: string;
  name: string;
  value: number;
  file?: string;
}

export function useRepos() {
  return useQuery<Repository[]>({
    queryKey: ['repos'],
    queryFn: async () => {
      const { data } = await repoClient.get('/repos');
      return data.data || data;
    },
  });
}

export function useRepo(id: string) {
  return useQuery<Repository>({
    queryKey: ['repos', id],
    queryFn: async () => {
      const { data } = await repoClient.get(`/repos/${id}`);
      return data.data || data;
    },
    enabled: !!id,
  });
}

export function useRepoSmells(id: string) {
  return useQuery<CodeSmell[]>({
    queryKey: ['repos', id, 'smells'],
    queryFn: async () => {
      const { data } = await repoClient.get(`/repos/${id}/smells`);
      return data.data || data;
    },
    enabled: !!id,
  });
}

export function useRepoMetrics(id: string) {
  return useQuery<RepoMetric[]>({
    queryKey: ['repos', id, 'metrics'],
    queryFn: async () => {
      const { data } = await repoClient.get(`/repos/${id}/metrics`);
      return data.data || data;
    },
    enabled: !!id,
  });
}

export function useUploadRepo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, file }: { name: string; file: File }) => {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('file', file);
      const { data } = await repoClient.post('/repos', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data || data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['repos'] }),
  });
}
