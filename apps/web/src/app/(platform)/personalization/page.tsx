'use client';

import { useState } from 'react';
import {
  usePreferences,
  useSetPreference,
  useMemory,
  useCreateMemory,
  useDeleteMemory,
} from '@/hooks/use-personalization';
import {
  Brain,
  Settings2,
  Plus,
  Trash2,
  Save,
  Loader2,
  Lightbulb,
  Tag,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';

type Tab = 'memory' | 'preferences';

export default function PersonalizationPage() {
  const [tab, setTab] = useState<Tab>('memory');

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold">Personalization</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your AI memory and preferences for personalized responses
        </p>
      </div>

      <div className="flex gap-1 border-b border-border/50">
        <button
          onClick={() => setTab('memory')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === 'memory' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Brain className="h-4 w-4" />
          Memory
        </button>
        <button
          onClick={() => setTab('preferences')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === 'preferences' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Settings2 className="h-4 w-4" />
          Preferences
        </button>
      </div>

      {tab === 'memory' ? <MemorySection /> : <PreferencesSection />}
    </div>
  );
}

function MemorySection() {
  const { data: memories, isLoading } = useMemory();
  const createMemory = useCreateMemory();
  const deleteMemory = useDeleteMemory();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ content: '', category: 'general', importance: 5 });

  const handleCreate = async () => {
    if (!form.content.trim()) {
      toast.error('Please enter memory content');
      return;
    }
    try {
      await createMemory.mutateAsync(form);
      toast.success('Memory saved');
      setForm({ content: '', category: 'general', importance: 5 });
      setShowForm(false);
    } catch {
      toast.error('Failed to save memory');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMemory.mutateAsync(id);
      toast.success('Memory deleted');
    } catch {
      toast.error('Failed to delete memory');
    }
  };

  const categories = ['general', 'coding', 'architecture', 'debugging', 'preferences'];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Memories help the AI remember important context about your work
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Memory
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-border/50 bg-card p-5 space-y-3 animate-fade-in-up">
          <textarea
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder="What should the AI remember about you or your work?"
            rows={3}
            className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary resize-none"
          />
          <div className="flex gap-3 items-end">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 block rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Importance (1-10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.importance}
                onChange={(e) => setForm({ ...form, importance: Number(e.target.value) })}
                className="mt-1 block w-20 rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <button
              onClick={handleCreate}
              disabled={createMemory.isPending}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {createMemory.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl border border-border/50 bg-card skeleton" />
          ))}
        </div>
      ) : !memories?.length ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/50 bg-card/50 py-16">
          <Brain className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">No memories yet</p>
          <button onClick={() => setShowForm(true)} className="mt-3 text-sm text-primary hover:underline">
            Add your first memory
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {memories.map((mem) => (
            <div
              key={mem.id}
              className="group rounded-xl border border-border/50 bg-card p-4 flex items-start gap-3 hover:border-primary/20 transition-colors"
            >
              <div className="rounded-lg p-2 bg-primary/10">
                <Lightbulb className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm">{mem.content}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Tag className="h-3 w-3" />
                    {mem.category}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Star className="h-3 w-3" />
                    {mem.importance}/10
                  </span>
                  <span className="text-[11px] text-muted-foreground/50">
                    {new Date(mem.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <button
                onClick={() => handleDelete(mem.id)}
                className="rounded-md p-1.5 text-muted-foreground/0 group-hover:text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PreferencesSection() {
  const { data: preferences, isLoading } = usePreferences();
  const setPreference = useSetPreference();
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  const handleSet = async () => {
    if (!newKey.trim()) {
      toast.error('Please enter a preference key');
      return;
    }
    try {
      await setPreference.mutateAsync({ key: newKey, value: newValue });
      toast.success('Preference saved');
      setNewKey('');
      setNewValue('');
    } catch {
      toast.error('Failed to save preference');
    }
  };

  const commonPrefs = [
    { key: 'theme', desc: 'UI theme (dark/light)' },
    { key: 'code_style', desc: 'Preferred code style' },
    { key: 'language', desc: 'Preferred programming language' },
    { key: 'response_length', desc: 'AI response verbosity (concise/detailed)' },
    { key: 'auto_format', desc: 'Auto-format code (true/false)' },
  ];

  return (
    <div className="space-y-4">
      {/* Add preference */}
      <div className="rounded-xl border border-border/50 bg-card p-5 space-y-3">
        <h3 className="text-sm font-semibold">Set Preference</h3>
        <div className="flex gap-3">
          <input
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="Key (e.g., theme)"
            className="flex-1 rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <input
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="Value"
            className="flex-1 rounded-lg border border-border/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button
            onClick={handleSet}
            disabled={setPreference.isPending}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {setPreference.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {commonPrefs.map((p) => (
            <button
              key={p.key}
              onClick={() => setNewKey(p.key)}
              className="rounded-full border border-border/50 px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              title={p.desc}
            >
              {p.key}
            </button>
          ))}
        </div>
      </div>

      {/* Current preferences */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl border border-border/50 bg-card skeleton" />
          ))}
        </div>
      ) : !preferences?.length ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/50 bg-card/50 py-12">
          <Settings2 className="h-8 w-8 text-muted-foreground/30 mb-2" />
          <p className="text-sm text-muted-foreground">No preferences set yet</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border/50 bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50 bg-muted/30">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Key</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Value</th>
              </tr>
            </thead>
            <tbody>
              {preferences.map((p) => (
                <tr key={p.id} className="border-b border-border/30 last:border-0">
                  <td className="px-4 py-3 font-mono text-xs font-medium">{p.key}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {typeof p.value === 'object' ? JSON.stringify(p.value) : String(p.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
