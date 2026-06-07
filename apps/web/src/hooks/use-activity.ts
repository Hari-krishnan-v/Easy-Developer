'use client';

import { useQuery } from '@tanstack/react-query';

const ACTIVITY_API = process.env.NEXT_PUBLIC_ACTIVITY_API_URL || 'http://localhost:3001';

export interface ActivityEvent {
  id: string;
  type: string;
  category: string;
  timestamp: number;
  sessionId: string;
  userId?: string;
  data: Record<string, any>;
  meta: Record<string, any>;
}

export interface ActivitySession {
  id: string;
  userId?: string;
  startedAt: string;
  endedAt?: string;
  userAgent?: string;
  ip?: string;
  meta?: Record<string, any>;
}

export interface ActivityStats {
  totalEvents: number;
  uniqueSessions: number;
  eventsByCategory: { category: string; count: number }[];
  topEventTypes: { type: string; count: number }[];
}

export function useActivityStats() {
  return useQuery<ActivityStats>({
    queryKey: ['activity-stats'],
    queryFn: async () => {
      const res = await fetch(`${ACTIVITY_API}/api/events/stats`);
      const json = await res.json();
      return json.data;
    },
    refetchInterval: 10000,
  });
}

export function useActivityEvents(params?: {
  category?: string;
  type?: string;
  limit?: number;
}) {
  return useQuery<ActivityEvent[]>({
    queryKey: ['activity-events', params],
    queryFn: async () => {
      const query = new URLSearchParams();
      if (params?.category) query.set('category', params.category);
      if (params?.type) query.set('type', params.type);
      query.set('limit', String(params?.limit || 50));
      const res = await fetch(`${ACTIVITY_API}/api/events?${query}`);
      const json = await res.json();
      return json.data;
    },
    refetchInterval: 5000,
  });
}

export function useActivitySessions(limit = 20) {
  return useQuery<ActivitySession[]>({
    queryKey: ['activity-sessions', limit],
    queryFn: async () => {
      const res = await fetch(`${ACTIVITY_API}/api/sessions?limit=${limit}`);
      const json = await res.json();
      return json.data;
    },
    refetchInterval: 10000,
  });
}
