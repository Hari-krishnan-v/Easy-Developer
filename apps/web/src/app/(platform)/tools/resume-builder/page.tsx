'use client';

import { useEffect, useMemo, useState } from 'react';
import { aiClient } from '@/lib/api-client';
import { FileText, Upload, Sparkles, Download, Wand2, Briefcase } from 'lucide-react';

type ResumeData = {
  personal?: {
    fullName?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    github?: string;
    website?: string;
  };
  summary?: string;
  skills?: string[];
  experience?: Array<{
    title?: string;
    company?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    bullets?: string[];
  }>;
  education?: Array<{
    degree?: string;
    school?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    gpa?: string;
  }>;
  certifications?: Array<{ name?: string; issuer?: string; date?: string }>;
  projects?: Array<{ name?: string; role?: string; description?: string; tech?: string[]; link?: string; bullets?: string[] }>;
  languages?: Array<{ name: string; level?: string }>;
  hobbies?: string[];
};

type AtsAnalysis = {
  score: number;
  gaps: string[];
  weakPoints: string[];
  missingSections: string[];
  keywordMatch?: { matched: string[]; missing: string[] };
  suggestions: string[];
};

type Template = {
  id: string;
  name: string;
  profession: string;
  description: string;
};

const PROFESSIONS = [
  { id: 'software-engineer', label: 'Software Engineer' },
  { id: 'data-scientist', label: 'Data Scientist' },
  { id: 'devops', label: 'DevOps / SRE' },
  { id: 'product-manager', label: 'Product Manager' },
  { id: 'designer', label: 'Designer' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'sales', label: 'Sales' },
  { id: 'finance', label: 'Finance / Accounting' },
  { id: 'hr', label: 'HR' },
  { id: 'other', label: 'Other' },
];

type Step = 'profession' | 'upload' | 'edit' | 'job' | 'export';

export default function ResumeBuilderPage() {
  const [step, setStep] = useState<Step>('profession');
  const [profession, setProfession] = useState('software-engineer');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState<string>('');
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState<string>('');
  const [data, setData] = useState<ResumeData>({});
  const [analysis, setAnalysis] = useState<AtsAnalysis | null>(null);
  const [jobDescription, setJobDescription] = useState('');
  const [finalText, setFinalText] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [loading, setLoading] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await aiClient.post('/tools/resume/templates', { profession });
        const payload = res.data.data ?? res.data;
        setTemplates(payload.templates || []);
        if (payload.suggested) setTemplateId(payload.suggested.id);
      } catch {
        /* noop */
      }
    })();
  }, [profession]);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    const ext = file.name.split('.').pop()?.toLowerCase();
    // TXT → read client-side. PDF/DOCX → server-side extraction + analyze in one call.
    if (ext === 'txt') {
      setResumeText(await file.text());
      return;
    }
    setLoading('analyze');
    try {
      const form = new FormData();
      form.append('file', file);
      if (profession) form.append('profession', profession);
      const res = await aiClient.post('/tools/resume/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      // Response shape: { data, analysis, resumeText, filename } — possibly
      // wrapped as { success, data: {...} } by upstream interceptors.
      const body = res.data;
      const envelope =
        body && typeof body === 'object' && 'analysis' in body
          ? body
          : body?.data ?? body;
      setResumeText(envelope.resumeText || '');
      setData(envelope.data || {});
      setAnalysis(envelope.analysis || null);
      setStep('edit');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      alert(`Upload failed: ${e.response?.data?.message || e.message || 'unknown error'}`);
    } finally {
      setLoading(null);
    }
  };

  const runAnalyze = async () => {
    if (!resumeText.trim()) {
      setStep('edit');
      return;
    }
    setLoading('analyze');
    try {
      const res = await aiClient.post('/tools/resume/analyze', {
        resumeText,
        profession,
        jobDescription: jobDescription || undefined,
      });
      const body = res.data;
      const envelope =
        body && typeof body === 'object' && 'analysis' in body ? body : body?.data ?? body;
      setData(envelope.data || {});
      setAnalysis(envelope.analysis || null);
      setStep('edit');
    } catch (err) {
      alert(`Analyze failed: ${(err as Error).message}`);
    } finally {
      setLoading(null);
    }
  };

  const runGenerate = async () => {
    setLoading('generate');
    try {
      const res = await aiClient.post('/tools/resume/generate', {
        data,
        jobDescription: jobDescription || undefined,
        profession,
        templateId,
      });
      const body = res.data;
      const envelope =
        body && typeof body === 'object' && 'analysis' in body ? body : body?.data ?? body;
      setData(envelope.data || data);
      setAnalysis(envelope.analysis || null);
      setFinalText(envelope.resumeText || '');
      setStep('export');
    } catch (err) {
      alert(`Generate failed: ${(err as Error).message}`);
    } finally {
      setLoading(null);
    }
  };

  const runCoverLetter = async () => {
    if (!jobDescription.trim()) {
      alert('Paste a job description first.');
      return;
    }
    setLoading('cover');
    try {
      const res = await aiClient.post('/tools/resume/cover-letter', {
        data,
        jobDescription,
        tone: 'professional',
      });
      const payload = res.data.data ?? res.data;
      setCoverLetter(payload.letter || '');
    } catch (err) {
      alert(`Cover letter failed: ${(err as Error).message}`);
    } finally {
      setLoading(null);
    }
  };

  const download = async (format: 'text' | 'docx') => {
    try {
      const res = await aiClient.post('/tools/resume/export', { data, format });
      const payload = res.data.data ?? res.data;
      const blob = new Blob([payload.content], { type: payload.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = payload.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Export failed: ${(err as Error).message}`);
    }
  };

  const downloadPdf = async () => {
    try {
      const res = await aiClient.post('/tools/resume/export', { data, format: 'html' });
      const payload = res.data.data ?? res.data;
      const w = window.open('', '_blank');
      if (!w) return;
      w.document.open();
      w.document.write(payload.content);
      w.document.close();
      w.focus();
      // Let styles apply before print dialog opens
      setTimeout(() => w.print(), 350);
    } catch (err) {
      alert(`Export failed: ${(err as Error).message}`);
    }
  };

  const scoreColor = useMemo(() => {
    if (!analysis) return 'text-muted-foreground';
    if (analysis.score >= 85) return 'text-green-500';
    if (analysis.score >= 70) return 'text-yellow-500';
    return 'text-red-500';
  }, [analysis]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-2">
        <FileText className="h-5 w-5 text-blue-400" />
        <h1 className="text-2xl font-bold tracking-tight">Resume Builder</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Build an ATS-optimized resume. Pick a profession, upload an existing resume,
        paste a job description, and export a 100% ATS-tailored version.
      </p>

      {/* Stepper */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(['profession', 'upload', 'edit', 'job', 'export'] as Step[]).map((s, i) => (
          <button
            key={s}
            onClick={() => setStep(s)}
            className={`rounded-full border px-3 py-1 capitalize transition ${
              step === s
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border/50 text-muted-foreground hover:border-border'
            }`}
          >
            {i + 1}. {s}
          </button>
        ))}
      </div>

      {/* Step: Profession */}
      {step === 'profession' && (
        <section className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4" />
            <h2 className="font-semibold">Select your profession</h2>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PROFESSIONS.map((p) => (
              <button
                key={p.id}
                onClick={() => setProfession(p.id)}
                className={`rounded-lg border px-3 py-2 text-sm transition ${
                  profession === p.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border/50 hover:border-border'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {templates.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Template</label>
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.description}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => setStep('upload')}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Continue
          </button>
        </section>
      )}

      {/* Step: Upload */}
      {step === 'upload' && (
        <section className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            <h2 className="font-semibold">Upload existing resume (optional)</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Accepts PDF, DOCX, TXT. For best parsing of PDF/DOCX, paste the text directly below.
          </p>
          <input
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            className="block w-full text-sm"
          />
          {fileName && <div className="text-xs text-muted-foreground">Loaded: {fileName}</div>}
          <textarea
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="...or paste your resume text here"
            className="h-48 w-full rounded-lg border border-input bg-background p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex gap-2">
            <button
              onClick={runAnalyze}
              disabled={loading === 'analyze'}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {loading === 'analyze' ? 'Analyzing...' : 'Analyze & Continue'}
            </button>
            <button
              onClick={() => setStep('edit')}
              className="rounded-lg border border-border/50 px-4 py-2 text-sm hover:border-border"
            >
              Skip — start blank
            </button>
          </div>
        </section>
      )}

      {/* Step: Edit */}
      {step === 'edit' && (
        <section className="space-y-6 rounded-2xl border border-border/50 bg-card p-6">
          <h2 className="font-semibold">Edit your resume</h2>

          {analysis && <AtsPanel analysis={analysis} scoreColor={scoreColor} />}

          <PersonalEditor data={data} setData={setData} />
          <SummaryEditor data={data} setData={setData} />
          <SkillsEditor data={data} setData={setData} />
          <ExperienceEditor data={data} setData={setData} />
          <EducationEditor data={data} setData={setData} />
          <SimpleListEditor
            title="Certifications"
            items={data.certifications || []}
            fields={['name', 'issuer', 'date']}
            onChange={(items) => setData({ ...data, certifications: items as ResumeData['certifications'] })}
          />
          <ProjectsEditor data={data} setData={setData} />
          <LanguagesEditor data={data} setData={setData} />
          <HobbiesEditor data={data} setData={setData} />

          <div className="flex gap-2">
            <button
              onClick={() => setStep('job')}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Next: Job description
            </button>
          </div>
        </section>
      )}

      {/* Step: Job */}
      {step === 'job' && (
        <section className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            <h2 className="font-semibold">Target job description</h2>
          </div>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job description here..."
            className="h-60 w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex flex-wrap gap-2">
            <button
              onClick={runGenerate}
              disabled={loading === 'generate'}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Wand2 className="h-4 w-4" />
              {loading === 'generate' ? 'Generating...' : 'Generate ATS-Optimized Resume'}
            </button>
            <button
              onClick={runCoverLetter}
              disabled={loading === 'cover'}
              className="rounded-lg border border-border/50 px-4 py-2 text-sm hover:border-border disabled:opacity-50"
            >
              {loading === 'cover' ? 'Writing...' : 'Generate cover letter'}
            </button>
          </div>
          {coverLetter && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Cover Letter</h3>
              <pre className="whitespace-pre-wrap rounded-lg bg-secondary/30 p-4 text-sm">{coverLetter}</pre>
            </div>
          )}
        </section>
      )}

      {/* Step: Export */}
      {step === 'export' && (
        <section className="space-y-4 rounded-2xl border border-border/50 bg-card p-6">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            <h2 className="font-semibold">Preview & Export</h2>
          </div>
          {analysis && <AtsPanel analysis={analysis} scoreColor={scoreColor} />}
          <pre className="max-h-[500px] overflow-auto whitespace-pre-wrap rounded-lg border border-border/50 bg-background p-6 font-mono text-xs">
            {finalText}
          </pre>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={downloadPdf}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Download PDF
            </button>
            <button
              onClick={() => download('docx')}
              className="rounded-lg border border-border/50 px-4 py-2 text-sm hover:border-border"
            >
              Download DOCX
            </button>
            <button
              onClick={() => download('text')}
              className="rounded-lg border border-border/50 px-4 py-2 text-sm hover:border-border"
            >
              Download TXT
            </button>
            <button
              onClick={() => setStep('edit')}
              className="rounded-lg border border-border/50 px-4 py-2 text-sm hover:border-border"
            >
              Back to edit
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

/* ─────────────────────────────── Sub-editors ─────────────────────────────── */

function AtsPanel({ analysis, scoreColor }: { analysis: AtsAnalysis; scoreColor: string }) {
  return (
    <div className="space-y-3 rounded-lg border border-border/50 bg-background p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">ATS Score</span>
        <span className={`text-2xl font-bold ${scoreColor}`}>{analysis.score}/100</span>
      </div>
      {analysis.missingSections.length > 0 && (
        <Row label="Missing sections" items={analysis.missingSections} tone="red" />
      )}
      {analysis.weakPoints.length > 0 && (
        <Row label="Weak points" items={analysis.weakPoints} tone="yellow" />
      )}
      {analysis.gaps.length > 0 && <Row label="Gaps" items={analysis.gaps} tone="yellow" />}
      {analysis.keywordMatch && (
        <>
          <Row label="Matched keywords" items={analysis.keywordMatch.matched} tone="green" />
          <Row label="Missing keywords" items={analysis.keywordMatch.missing} tone="red" />
        </>
      )}
      {analysis.suggestions.length > 0 && (
        <Row label="Suggestions" items={analysis.suggestions} tone="blue" />
      )}
    </div>
  );
}

function Row({
  label,
  items,
  tone,
}: {
  label: string;
  items: string[];
  tone: 'red' | 'yellow' | 'green' | 'blue';
}) {
  const color = {
    red: 'text-red-400',
    yellow: 'text-yellow-400',
    green: 'text-green-400',
    blue: 'text-blue-400',
  }[tone];
  return (
    <div>
      <div className={`text-xs font-semibold ${color}`}>{label}</div>
      <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
        {items.slice(0, 8).map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  textarea,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  textarea?: boolean;
}) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {textarea ? (
        <textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="h-24 w-full rounded-lg border border-input bg-background p-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      ) : (
        <input
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-input bg-background p-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      )}
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <h3 className="border-b border-border/30 pb-1 text-sm font-semibold">{title}</h3>;
}

function PersonalEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  const p = data.personal || {};
  const update = (patch: Partial<NonNullable<ResumeData['personal']>>) =>
    setData({ ...data, personal: { ...p, ...patch } });
  return (
    <div className="space-y-3">
      <SectionHeader title="Personal" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" value={p.fullName} onChange={(v) => update({ fullName: v })} />
        <Field label="Email" value={p.email} onChange={(v) => update({ email: v })} />
        <Field label="Phone" value={p.phone} onChange={(v) => update({ phone: v })} />
        <Field label="Location" value={p.location} onChange={(v) => update({ location: v })} />
        <Field label="LinkedIn" value={p.linkedin} onChange={(v) => update({ linkedin: v })} />
        <Field label="GitHub" value={p.github} onChange={(v) => update({ github: v })} />
        <Field label="Website" value={p.website} onChange={(v) => update({ website: v })} />
      </div>
    </div>
  );
}

function SummaryEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  return (
    <div className="space-y-3">
      <SectionHeader title="Summary" />
      <Field
        label="Professional summary"
        value={data.summary}
        onChange={(v) => setData({ ...data, summary: v })}
        textarea
      />
    </div>
  );
}

function SkillsEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  return (
    <div className="space-y-3">
      <SectionHeader title="Skills" />
      <Field
        label="Comma-separated skills"
        value={(data.skills || []).join(', ')}
        onChange={(v) =>
          setData({
            ...data,
            skills: v
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
      />
    </div>
  );
}

function ExperienceEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  const items = data.experience || [];
  const update = (i: number, patch: Partial<NonNullable<ResumeData['experience']>[number]>) => {
    const next = items.slice();
    next[i] = { ...next[i], ...patch };
    setData({ ...data, experience: next });
  };
  return (
    <div className="space-y-3">
      <SectionHeader title="Experience" />
      {items.map((e, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border/30 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Title" value={e.title} onChange={(v) => update(i, { title: v })} />
            <Field label="Company" value={e.company} onChange={(v) => update(i, { company: v })} />
            <Field label="Location" value={e.location} onChange={(v) => update(i, { location: v })} />
            <div className="grid grid-cols-2 gap-2">
              <Field label="Start" value={e.startDate} onChange={(v) => update(i, { startDate: v })} />
              <Field label="End" value={e.endDate} onChange={(v) => update(i, { endDate: v })} />
            </div>
          </div>
          <Field
            label="Bullets (one per line)"
            value={(e.bullets || []).join('\n')}
            onChange={(v) =>
              update(i, { bullets: v.split('\n').map((b) => b.trim()).filter(Boolean) })
            }
            textarea
          />
          <button
            onClick={() => setData({ ...data, experience: items.filter((_, j) => j !== i) })}
            className="text-xs text-red-400 hover:underline"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        onClick={() => setData({ ...data, experience: [...items, {}] })}
        className="text-xs text-primary hover:underline"
      >
        + Add experience
      </button>
    </div>
  );
}

function EducationEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  const items = data.education || [];
  const update = (i: number, patch: Partial<NonNullable<ResumeData['education']>[number]>) => {
    const next = items.slice();
    next[i] = { ...next[i], ...patch };
    setData({ ...data, education: next });
  };
  return (
    <div className="space-y-3">
      <SectionHeader title="Education" />
      {items.map((e, i) => (
        <div key={i} className="grid gap-2 rounded-lg border border-border/30 p-3 sm:grid-cols-2">
          <Field label="Degree" value={e.degree} onChange={(v) => update(i, { degree: v })} />
          <Field label="School" value={e.school} onChange={(v) => update(i, { school: v })} />
          <Field label="Location" value={e.location} onChange={(v) => update(i, { location: v })} />
          <Field label="GPA" value={e.gpa} onChange={(v) => update(i, { gpa: v })} />
          <Field label="Start" value={e.startDate} onChange={(v) => update(i, { startDate: v })} />
          <Field label="End" value={e.endDate} onChange={(v) => update(i, { endDate: v })} />
          <button
            onClick={() => setData({ ...data, education: items.filter((_, j) => j !== i) })}
            className="text-xs text-red-400 hover:underline sm:col-span-2"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        onClick={() => setData({ ...data, education: [...items, {}] })}
        className="text-xs text-primary hover:underline"
      >
        + Add education
      </button>
    </div>
  );
}

function SimpleListEditor({
  title,
  items,
  fields,
  onChange,
}: {
  title: string;
  items: Array<Record<string, string | undefined>>;
  fields: string[];
  onChange: (items: Array<Record<string, string | undefined>>) => void;
}) {
  return (
    <div className="space-y-3">
      <SectionHeader title={title} />
      {items.map((it, i) => (
        <div key={i} className="grid gap-2 rounded-lg border border-border/30 p-3 sm:grid-cols-3">
          {fields.map((f) => (
            <Field
              key={f}
              label={f}
              value={it[f]}
              onChange={(v) => {
                const next = items.slice();
                next[i] = { ...next[i], [f]: v };
                onChange(next);
              }}
            />
          ))}
          <button
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            className="text-xs text-red-400 hover:underline sm:col-span-3"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        onClick={() => onChange([...items, {}])}
        className="text-xs text-primary hover:underline"
      >
        + Add {title.toLowerCase()}
      </button>
    </div>
  );
}

function ProjectsEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  const items = data.projects || [];
  const update = (i: number, patch: Partial<NonNullable<ResumeData['projects']>[number]>) => {
    const next = items.slice();
    next[i] = { ...next[i], ...patch };
    setData({ ...data, projects: next });
  };
  return (
    <div className="space-y-3">
      <SectionHeader title="Projects" />
      {items.map((p, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border/30 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Name" value={p.name} onChange={(v) => update(i, { name: v })} />
            <Field label="Role" value={p.role} onChange={(v) => update(i, { role: v })} />
          </div>
          <Field label="Link" value={p.link} onChange={(v) => update(i, { link: v })} />
          <Field
            label="Description"
            value={p.description}
            onChange={(v) => update(i, { description: v })}
            textarea
          />
          <Field
            label="Tech (comma-separated)"
            value={(p.tech || []).join(', ')}
            onChange={(v) => update(i, { tech: v.split(',').map((t) => t.trim()).filter(Boolean) })}
          />
          <Field
            label="Bullets (one per line)"
            value={(p.bullets || []).join('\n')}
            onChange={(v) => update(i, { bullets: v.split('\n').map((b) => b.trim()).filter(Boolean) })}
            textarea
          />
          <button
            onClick={() => setData({ ...data, projects: items.filter((_, j) => j !== i) })}
            className="text-xs text-red-400 hover:underline"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        onClick={() => setData({ ...data, projects: [...items, {}] })}
        className="text-xs text-primary hover:underline"
      >
        + Add project
      </button>
    </div>
  );
}

function LanguagesEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  const items = data.languages || [];
  return (
    <div className="space-y-3">
      <SectionHeader title="Languages" />
      {items.map((l, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-3">
          <Field
            label="Language"
            value={l.name}
            onChange={(v) => {
              const next = items.slice();
              next[i] = { ...next[i], name: v };
              setData({ ...data, languages: next });
            }}
          />
          <Field
            label="Level"
            value={l.level}
            onChange={(v) => {
              const next = items.slice();
              next[i] = { ...next[i], level: v };
              setData({ ...data, languages: next });
            }}
          />
          <button
            onClick={() => setData({ ...data, languages: items.filter((_, j) => j !== i) })}
            className="text-xs text-red-400 hover:underline"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        onClick={() => setData({ ...data, languages: [...items, { name: '' }] })}
        className="text-xs text-primary hover:underline"
      >
        + Add language
      </button>
    </div>
  );
}

function HobbiesEditor({ data, setData }: { data: ResumeData; setData: (d: ResumeData) => void }) {
  return (
    <div className="space-y-3">
      <SectionHeader title="Hobbies" />
      <Field
        label="Comma-separated"
        value={(data.hobbies || []).join(', ')}
        onChange={(v) =>
          setData({
            ...data,
            hobbies: v.split(',').map((s) => s.trim()).filter(Boolean),
          })
        }
      />
    </div>
  );
}
