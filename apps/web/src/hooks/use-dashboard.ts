import { useQuery } from '@tanstack/react-query';
import { aiClient, docsClient } from '@/lib/api-client';

export function useDashboardStats() {
  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await aiClient.get('/conversations');
      const data = res.data.data ?? res.data;
      return Array.isArray(data) ? data : data?.conversations ?? [];
    },
  });

  const sources = useQuery({
    queryKey: ['sources'],
    queryFn: async () => {
      const res = await docsClient.get('/sources');
      return res.data.data ?? res.data ?? [];
    },
  });

  const sourceList = Array.isArray(sources.data) ? sources.data : [];
  const convList = Array.isArray(conversations.data) ? conversations.data : [];

  const totalConversations = convList.length;
  const totalSources = sourceList.length;
  const totalPages = sourceList.reduce((sum: number, s: any) => sum + (s.pageCount || 0), 0);
  const totalChunks = sourceList.reduce((sum: number, s: any) => sum + (s.chunkCount || 0), 0);
  const completedSources = sourceList.filter((s: any) => s.status === 'completed').length;
  const crawlingSources = sourceList.filter((s: any) => s.status === 'crawling').length;

  return {
    isLoading: conversations.isLoading || sources.isLoading,
    stats: {
      totalConversations,
      totalSources,
      totalPages,
      totalChunks,
      completedSources,
      crawlingSources,
    },
    recentConversations: convList.slice(0, 5),
    recentSources: sourceList.slice(0, 5),
  };
}
