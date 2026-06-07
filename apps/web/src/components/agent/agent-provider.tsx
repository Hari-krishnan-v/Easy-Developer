'use client';

import { useAgent } from '@/hooks/use-agent';

export function AgentProvider({ children }: { children: React.ReactNode }) {
  // Initialize the agent WebSocket connection
  useAgent();
  return <>{children}</>;
}
