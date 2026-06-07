'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { securityClient } from '@/lib/api-client';

export interface SecurityScan {
  id: string;
  repoId: string;
  status: string;
  totalFindings?: number;
  criticalCount?: number;
  highCount?: number;
  mediumCount?: number;
  lowCount?: number;
  createdAt: string;
  completedAt?: string;
}

export interface SecurityFinding {
  id: string;
  scanId: string;
  ruleId: string;
  severity: string;
  title: string;
  description: string;
  file: string;
  line?: number;
  category: string;
  recommendation?: string;
}

export function useCreateScan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (repoId: string) => {
      const { data } = await securityClient.post('/scans', { repoId });
      return data.data || data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['scans'] }),
  });
}

export function useScan(id: string) {
  return useQuery<SecurityScan>({
    queryKey: ['scans', id],
    queryFn: async () => {
      const { data } = await securityClient.get(`/scans/${id}`);
      return data.data || data;
    },
    enabled: !!id,
  });
}

export function useScanFindings(id: string) {
  return useQuery<SecurityFinding[]>({
    queryKey: ['scans', id, 'findings'],
    queryFn: async () => {
      const { data } = await securityClient.get(`/scans/${id}/findings`);
      return data.data || data;
    },
    enabled: !!id,
  });
}
