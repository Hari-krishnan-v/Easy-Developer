'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { personalClient } from '@/lib/api-client';

export interface Preference {
  id: string;
  key: string;
  value: any;
}

export interface MemoryEntry {
  id: string;
  content: string;
  category: string;
  importance: number;
  createdAt: string;
}

export function usePreferences() {
  return useQuery<Preference[]>({
    queryKey: ['preferences'],
    queryFn: async () => {
      const { data } = await personalClient.get('/preferences');
      return data.data || data;
    },
  });
}

export function useSetPreference() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: any }) => {
      const { data } = await personalClient.put('/preferences', { key, value });
      return data.data || data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['preferences'] }),
  });
}

export function useMemory() {
  return useQuery<MemoryEntry[]>({
    queryKey: ['memory'],
    queryFn: async () => {
      const { data } = await personalClient.get('/memory');
      return data.data || data;
    },
  });
}

export function useCreateMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { content: string; category: string; importance?: number }) => {
      const { data } = await personalClient.post('/memory', body);
      return data.data || data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['memory'] }),
  });
}

export function useDeleteMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await personalClient.delete(`/memory/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['memory'] }),
  });
}
