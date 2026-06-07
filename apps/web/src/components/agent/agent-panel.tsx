'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Trash2, X, Mic, MicOff, Volume2 } from 'lucide-react';
import { useAgentStore } from '@/stores/agent-store';
import { useAgent } from '@/hooks/use-agent';
import { CommandCard } from './command-card';
import { CodeFixCard } from './code-fix-card';
import { ProactiveAlertCard } from './proactive-alert';

export function AgentPanel() {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const store = useAgentStore();
  const agent = useAgent();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [store.messages, store.pendingCommands, store.proactiveAlerts, store.codeAnalyses]);

  const handleSend = () => {
    if (!input.trim()) return;
    agent.sendMessage(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      const result = event.results[event.results.length - 1];
      if (result.isFinal) {
        const text = result[0].transcript;
        setInput('');
        agent.sendMessage(text);
      } else {
        setInput(result[0].transcript);
      }
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const moodEmoji: Record<string, string> = {
    neutral: '',
    happy: '',
    focused: '',
    concerned: '',
    excited: '',
  };

  return (
    <div className="flex flex-col w-[380px] h-[520px] rounded-2xl border border-border/50 bg-background/95 backdrop-blur-xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-muted/30">
        <div className="flex items-center gap-2">
          <div className="relative">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-sm">
              {moodEmoji[store.mood] || ''}
            </div>
            <div
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background ${
                store.status === 'idle'
                  ? 'bg-green-500'
                  : store.status === 'thinking'
                    ? 'bg-yellow-500 animate-pulse'
                    : store.status === 'speaking'
                      ? 'bg-blue-500 animate-pulse'
                      : 'bg-orange-500'
              }`}
            />
          </div>
          <div>
            <span className="text-sm font-semibold">JARVIS</span>
            <span className="block text-[10px] text-muted-foreground capitalize">
              {!store.isConnected ? 'disconnected' : store.isOffline ? 'offline mode' : store.status}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => store.clearMessages()}
            className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
            title="Clear history"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => store.togglePanel()}
            className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Proactive Alerts */}
        {store.proactiveAlerts.map((alert) => (
          <ProactiveAlertCard
            key={alert.id}
            alert={alert}
            onDismiss={store.dismissAlert}
          />
        ))}

        {/* Pending Commands */}
        {store.pendingCommands.map((cmd) => (
          <CommandCard
            key={cmd.commandId}
            command={cmd}
            onApprove={agent.approveCommand}
            onReject={agent.rejectCommand}
          />
        ))}

        {/* Code Analyses */}
        {store.codeAnalyses.map((analysis) => (
          <CodeFixCard
            key={analysis.id}
            analysis={analysis}
            onApplyFix={agent.approveFix}
            onDismiss={store.removeCodeAnalysis}
          />
        ))}

        {/* Chat Messages */}
        {store.messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : msg.role === 'system'
                    ? 'bg-muted/50 text-muted-foreground text-xs italic'
                    : 'bg-muted/80'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border/50 p-3">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleListening}
            className={`p-2 rounded-lg transition-colors ${
              isListening
                ? 'bg-red-500/20 text-red-500'
                : 'hover:bg-muted/50 text-muted-foreground'
            }`}
            title={isListening ? 'Stop listening' : 'Start voice input'}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Talk to JARVIS..."
            className="flex-1 bg-muted/30 rounded-lg px-3 py-2 text-sm outline-none placeholder:text-muted-foreground/50 focus:ring-1 focus:ring-primary/50"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="p-2 rounded-lg bg-primary text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
