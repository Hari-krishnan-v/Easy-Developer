'use client';

import { useAgentStore } from '@/stores/agent-store';
import { AgentPanel } from './agent-panel';

const moodGradients: Record<string, string> = {
  neutral: 'from-blue-500 via-cyan-400 to-blue-600',
  happy: 'from-green-400 via-emerald-400 to-teal-500',
  focused: 'from-orange-400 via-amber-400 to-yellow-500',
  concerned: 'from-red-400 via-rose-400 to-pink-500',
  excited: 'from-purple-400 via-violet-400 to-indigo-500',
};

export function JarvisOrb() {
  const { isExpanded, mood, status, unreadCount, isEnabled, isConnected, isOffline, togglePanel } = useAgentStore();

  if (!isEnabled) return null;

  // Gray out when disconnected/offline
  const gradient = !isConnected
    ? 'from-gray-500 via-gray-400 to-gray-600'
    : moodGradients[mood] || moodGradients.neutral;
  const isActive = status !== 'idle';

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {isExpanded && <AgentPanel />}

      {/* Orb */}
      <button
        onClick={togglePanel}
        className="group relative"
        title="JARVIS"
      >
        {/* Outer glow */}
        <div
          className={`absolute inset-0 rounded-full bg-gradient-to-br ${gradient} blur-md opacity-40 ${
            isActive ? 'animate-pulse' : 'group-hover:opacity-60'
          } transition-opacity`}
        />

        {/* Orb body */}
        <div
          className={`relative h-14 w-14 rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg transition-transform ${
            isActive ? 'scale-110' : 'group-hover:scale-105'
          }`}
        >
          {/* Inner glow */}
          <div className="absolute inset-1 rounded-full bg-gradient-to-br from-white/20 to-transparent" />

          {/* Icon */}
          <span className="relative text-white text-lg font-bold">J</span>

          {/* Speaking animation rings */}
          {status === 'speaking' && (
            <>
              <div className="absolute inset-0 rounded-full border-2 border-white/30 animate-ping" />
              <div className="absolute -inset-1 rounded-full border border-white/10 animate-ping [animation-delay:150ms]" />
            </>
          )}
        </div>

        {/* Unread badge */}
        {unreadCount > 0 && !isExpanded && (
          <div className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </div>
        )}

        {/* Status indicator */}
        {status === 'thinking' && (
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
            <div className="h-1 w-1 rounded-full bg-white animate-bounce [animation-delay:0ms]" />
            <div className="h-1 w-1 rounded-full bg-white animate-bounce [animation-delay:150ms]" />
            <div className="h-1 w-1 rounded-full bg-white animate-bounce [animation-delay:300ms]" />
          </div>
        )}

        {/* Offline/disconnected indicator */}
        {(!isConnected || isOffline) && (
          <div className="absolute -bottom-1 -left-1 h-4 w-4 rounded-full bg-gray-600 border-2 border-background flex items-center justify-center">
            <div className="h-1.5 w-1.5 rounded-full bg-gray-400" />
          </div>
        )}
      </button>
    </div>
  );
}
