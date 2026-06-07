import { useAgentStore } from '@/stores/agent-store';
import { AgentPanel } from './AgentPanel';

const moods: Record<string, { color: string; glow: string }> = {
  neutral:   { color: '#638cff', glow: 'rgba(99,140,255,0.35)' },
  happy:     { color: '#3dd68c', glow: 'rgba(61,214,140,0.35)' },
  focused:   { color: '#f0b429', glow: 'rgba(240,180,41,0.35)' },
  concerned: { color: '#f06565', glow: 'rgba(240,101,101,0.35)' },
  excited:   { color: '#a78bfa', glow: 'rgba(167,139,250,0.35)' },
};

export function JarvisOrb() {
  const store = useAgentStore();
  const { isExpanded, mood, status, unreadCount, isConnected, isOffline } = store;

  if (isExpanded) return <AgentPanel />;

  const off = !isConnected || isOffline;
  const m = off ? { color: '#555e70', glow: 'rgba(85,94,112,0.15)' } : (moods[mood] || moods.neutral);
  const thinking = status === 'thinking';
  const speaking = status === 'speaking';
  const listening = status === 'listening';
  const active = thinking || speaking || listening;

  const handleClick = async () => {
    await window.jarvis.togglePanel();
    store.togglePanel();
  };

  return (
    <button
      onClick={handleClick}
      className="no-drag group relative w-full h-full flex items-center justify-center cursor-pointer outline-none"
      title="Click to expand JARVIS"
    >
      {/* L1: Ambient halo */}
      <div
        className={`absolute inset-[-10px] rounded-full blur-2xl transition-opacity duration-700
          ${active ? 'opacity-100 orb-ambient-pulse' : 'opacity-0 group-hover:opacity-50'}`}
        style={{ background: `radial-gradient(circle, ${m.glow}, transparent 70%)` }}
      />

      {/* L2: Outer halo ring — segmented dashes */}
      <div className="absolute inset-[-6px] rounded-full orb-halo-spin" style={{ opacity: off ? 0.15 : 0.5 }}>
        <svg viewBox="0 0 70 70" className="w-full h-full" fill="none">
          <circle cx="35" cy="35" r="33" stroke={m.color} strokeWidth="0.6"
            strokeDasharray="6 10 3 14" strokeOpacity="0.5" />
        </svg>
      </div>

      {/* L3: Inner counter-ring */}
      <div className="absolute inset-[-2px] rounded-full orb-halo-reverse" style={{ opacity: off ? 0.1 : 0.35 }}>
        <svg viewBox="0 0 62 62" className="w-full h-full" fill="none">
          <circle cx="31" cy="31" r="29.5" stroke={m.color} strokeWidth="0.4"
            strokeDasharray="4 9 2 11" strokeOpacity="0.4" />
        </svg>
      </div>

      {/* L4: Listening expanding rings */}
      {listening && [0, 0.5, 1].map((d) => (
        <div key={d} className="absolute inset-[-3px] rounded-full orb-listen-ring"
          style={{ border: `1.5px solid ${m.color}`, opacity: 0.35 - d * 0.1, animationDelay: `${d}s` }} />
      ))}

      {/* L5: Thinking conic sweep */}
      {thinking && (
        <div className="absolute inset-[-4px] rounded-full"
          style={{ animation: 'orb-think-sweep 1.4s linear infinite' }}>
          <div className="w-full h-full rounded-full" style={{
            background: `conic-gradient(from 0deg, transparent 0%, ${m.color}cc 20%, transparent 40%)`,
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
            WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
          }} />
        </div>
      )}

      {/* L6: Speaking pulse */}
      {speaking && (
        <div className="absolute inset-0 rounded-full orb-speak-ripple" />
      )}

      {/* L7: Orbiting particles */}
      {!off && [
        { dur: '3.5s', delay: '0s', angle: '0deg', size: 2.5, opacity: 0.8 },
        { dur: '5s', delay: '1.5s', angle: '120deg', size: 2, opacity: 0.5 },
        { dur: '6.5s', delay: '3s', angle: '240deg', size: 1.5, opacity: 0.35 },
      ].map((p, i) => (
        <div key={i} className="orb-particle" style={{
          '--duration': p.dur,
          '--start-angle': p.angle,
          width: p.size, height: p.size,
          opacity: p.opacity,
          animationDelay: p.delay,
          background: m.color,
          boxShadow: `0 0 5px ${m.glow}`,
        } as React.CSSProperties} />
      ))}

      {/* CORE ORB */}
      <div
        className={`relative h-[48px] w-[48px] rounded-full flex items-center justify-center
          transition-transform duration-500
          ${active ? 'orb-core-breathe' : 'orb-float group-hover:scale-110'}`}
        style={{
          background: `radial-gradient(circle at 38% 32%, ${m.color}ee, ${m.color}88 55%, ${m.color}33 100%)`,
          boxShadow: `
            0 0 20px ${m.glow},
            0 0 50px ${m.glow.replace('0.35', '0.1')},
            inset 0 -4px 12px rgba(0,0,0,0.2),
            inset 0 2px 8px rgba(255,255,255,0.08)
          `,
        }}
      >
        {/* Specular highlight */}
        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
          <div className="absolute top-[2px] left-[7px] right-[7px] h-[42%] rounded-full"
            style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 100%)' }} />
        </div>

        {/* Concentric detail rings */}
        <div className="absolute inset-[5px] rounded-full border border-white/[0.08]" />
        <div className="absolute inset-[9px] rounded-full border border-white/[0.04]" />

        {/* Letter */}
        <span className="relative text-white text-[17px] font-semibold select-none"
          style={{ textShadow: `0 0 10px ${m.color}, 0 1px 3px rgba(0,0,0,0.4)`, letterSpacing: '0.5px' }}>
          J
        </span>
      </div>

      {/* Badge */}
      {unreadCount > 0 && (
        <div className="absolute -top-1 -right-1 badge-pop z-10">
          <div className="h-[18px] min-w-[18px] px-1 rounded-full bg-[var(--red)] text-white text-[9px] font-bold
            flex items-center justify-center"
            style={{ boxShadow: '0 0 8px rgba(240,101,101,0.5), 0 2px 6px rgba(0,0,0,0.3)' }}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </div>
        </div>
      )}

      {/* Connection dot */}
      <div className={`absolute bottom-[-2px] right-[-2px] h-[10px] w-[10px] rounded-full
        border-[1.5px] border-[#0a0e1c] z-10 transition-colors duration-500
        ${off ? 'bg-[#555e70]'
          : active ? 'bg-[var(--amber)] status-glow text-[var(--amber)]'
          : 'bg-[var(--green)]'}`}
      />

      {/* Thinking dots */}
      {thinking && (
        <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 flex gap-[3px]">
          {[0,1,2].map(i => (
            <div key={i} className="dot-bounce rounded-full"
              style={{ width: 3, height: 3, background: m.color }} />
          ))}
        </div>
      )}
    </button>
  );
}
