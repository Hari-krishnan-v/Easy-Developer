import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { docsClient } from '@/lib/api-client';

export function useSources() {
  return useQuery({
    queryKey: ['sources'],
    queryFn: async () => {
      const res = await docsClient.get('/sources');
      return res.data.data ?? res.data;
    },
  });
}

export function useSource(id: string) {
  return useQuery({
    queryKey: ['source', id],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useSourceSummary(id: string) {
  return useQuery({
    queryKey: ['source-summary', id],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}/summary`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useSourcePages(id: string) {
  return useQuery({
    queryKey: ['source-pages', id],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}/pages`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useSourcePage(sourceId: string, pageId: string) {
  return useQuery({
    queryKey: ['source-page', sourceId, pageId],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${sourceId}/pages/${pageId}`);
      return res.data.data ?? res.data;
    },
    enabled: !!sourceId && !!pageId,
  });
}

export function useSourceChunks(id: string, limit = 50, offset = 0) {
  return useQuery({
    queryKey: ['source-chunks', id, limit, offset],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}/chunks?limit=${limit}&offset=${offset}`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useCreateSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { name: string; url: string; type: string }) => {
      const res = await docsClient.post('/sources', data);
      return res.data.data ?? res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });
}

export function useCrawlSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sourceId: string) => {
      const res = await docsClient.post(`/sources/${sourceId}/crawl`);
      return res.data.data ?? res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });
}

export function useSourceSeo(id: string) {
  return useQuery({
    queryKey: ['source-seo', id],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}/seo`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useSourceSeoSummary(id: string) {
  return useQuery({
    queryKey: ['source-seo-summary', id],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}/seo/summary`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useDownloadReport(id: string) {
  return useMutation({
    mutationFn: async () => {
      const res = await docsClient.get(`/sources/${id}/report/pdf`, { responseType: 'blob' });
      // Trigger download
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `seo-report-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    },
  });
}

export function useSourceKeywords(id: string, category?: string) {
  return useQuery({
    queryKey: ['source-keywords', id, category],
    queryFn: async () => {
      const params = category && category !== 'all' ? `?category=${category}` : '';
      const res = await docsClient.get(`/sources/${id}/seo/keywords${params}`);
      return res.data.data ?? res.data;
    },
    enabled: !!id,
  });
}

export function useReportPreview(id: string, enabled = false) {
  return useQuery({
    queryKey: ['report-preview', id],
    queryFn: async () => {
      const res = await docsClient.get(`/sources/${id}/report/preview`);
      return res.data.data ?? res.data;
    },
    enabled: !!id && enabled,
  });
}

export function useDeleteSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sourceId: string) => {
      await docsClient.delete(`/sources/${sourceId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });
}
