import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import { PromptTemplateService } from '../llm/prompt/prompt-template.service';

export interface ResumeData {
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
}

export interface AtsAnalysis {
  score: number;
  gaps: string[];
  weakPoints: string[];
  missingSections: string[];
  keywordMatch?: { matched: string[]; missing: string[] };
  suggestions: string[];
}

export interface ResumeTemplate {
  id: string;
  name: string;
  profession: string;
  description: string;
}

const TEMPLATES: ResumeTemplate[] = [
  { id: 'swe-modern', name: 'Software Engineer — Modern', profession: 'software-engineer', description: 'Clean, single-column, ATS-first template for developers.' },
  { id: 'swe-classic', name: 'Software Engineer — Classic', profession: 'software-engineer', description: 'Traditional ATS layout with clear section headers.' },
  { id: 'data-scientist', name: 'Data Scientist', profession: 'data-scientist', description: 'Emphasis on skills, projects, publications.' },
  { id: 'product-manager', name: 'Product Manager', profession: 'product-manager', description: 'Impact-driven bullets, metrics-forward.' },
  { id: 'designer', name: 'Designer', profession: 'designer', description: 'ATS-safe but with room for portfolio links.' },
  { id: 'marketing', name: 'Marketing', profession: 'marketing', description: 'Campaign outcomes and KPIs highlighted.' },
  { id: 'sales', name: 'Sales', profession: 'sales', description: 'Quota attainment and deal metrics prominent.' },
  { id: 'finance', name: 'Finance / Accounting', profession: 'finance', description: 'Conservative, numbers-driven template.' },
  { id: 'hr', name: 'HR', profession: 'hr', description: 'People-focused, traditional ATS format.' },
  { id: 'devops', name: 'DevOps / SRE', profession: 'devops', description: 'Tools-forward with infrastructure metrics.' },
  { id: 'generic', name: 'Universal ATS', profession: 'other', description: 'Safe template that passes any ATS parser.' },
];

const REQUIRED_SECTIONS = ['personal', 'summary', 'skills', 'experience', 'education'];

@Injectable()
export class ResumeBuilderService {
  constructor(
    private readonly llm: LlmService,
    private readonly promptTemplate: PromptTemplateService,
  ) {}

  listTemplates(profession?: string): ResumeTemplate[] {
    if (!profession) return TEMPLATES;
    const matches = TEMPLATES.filter((t) => t.profession === profession);
    return matches.length ? matches : TEMPLATES.filter((t) => t.profession === 'other');
  }

  suggestTemplate(profession: string): ResumeTemplate {
    return (
      TEMPLATES.find((t) => t.profession === profession) ||
      TEMPLATES.find((t) => t.id === 'generic')!
    );
  }

  /**
   * Parse raw resume text and extract structured fields + ATS analysis.
   * Client is responsible for extracting text from PDF/DOCX before sending.
   */
  /**
   * Extract text from an uploaded file buffer (PDF/DOCX/TXT).
   * Throws a descriptive error on unsupported or unparseable content.
   */
  async extractTextFromFile(
    buffer: Buffer,
    filename: string,
    mimetype?: string,
  ): Promise<string> {
    const ext = (filename.split('.').pop() || '').toLowerCase();
    const isPdf = ext === 'pdf' || mimetype === 'application/pdf' || buffer.slice(0, 5).toString() === '%PDF-';
    const isDocx =
      ext === 'docx' ||
      mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (isPdf) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { PDFParse } = require('pdf-parse') as {
        PDFParse: new (opts: { data: Buffer }) => { getText: () => Promise<{ text: string }> };
      };
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      return (result.text || '').trim();
    }
    if (isDocx) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const mammoth = require('mammoth') as {
        extractRawText: (opts: { buffer: Buffer }) => Promise<{ value: string }>;
      };
      const result = await mammoth.extractRawText({ buffer });
      return (result.value || '').trim();
    }
    // Plain text fallback
    const text = buffer.toString('utf8');
    if (this.looksBinary(text)) {
      throw new Error(
        `Unsupported file format for "${filename}". Only PDF, DOCX, and TXT are supported.`,
      );
    }
    return text.trim();
  }

  /**
   * Heuristic: text is considered binary if <85% of chars are printable ASCII
   * or it starts with a known binary magic number.
   */
  private looksBinary(text: string): boolean {
    if (!text) return false;
    if (text.startsWith('%PDF-')) return true;
    if (text.startsWith('PK\u0003\u0004')) return true; // zip / docx / xlsx
    const sample = text.slice(0, 2000);
    let printable = 0;
    for (let i = 0; i < sample.length; i++) {
      const c = sample.charCodeAt(i);
      if ((c >= 32 && c <= 126) || c === 9 || c === 10 || c === 13) printable++;
    }
    return printable / sample.length < 0.85;
  }

  async analyze(
    resumeText: string,
    profession?: string,
    jobDescription?: string,
  ): Promise<{ data: ResumeData; analysis: AtsAnalysis }> {
    if (this.looksBinary(resumeText)) {
      throw new Error(
        'The resume text looks like raw binary (PDF/DOCX bytes). Please use the upload endpoint so the server can extract text, or paste plain text.',
      );
    }
    let data: ResumeData = {};
    try {
      const prompt = this.promptTemplate.render('resume-parse', {
        resumeText,
        profession,
      });
      const result = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.1, maxTokens: 6000 },
      );
      data = this.extractJson(result) || this.fallbackParse(resumeText);
    } catch {
      data = this.fallbackParse(resumeText);
    }

    // Fallback summary if LLM missed it
    if (!data.summary) {
      const m = resumeText.match(/(?:professional\s+summary|summary|profile|objective)[\s:]*\n+([\s\S]{60,800}?)(?:\n\s*\n|\n[A-Z][A-Z ]{3,}\n)/i);
      if (m) data.summary = m[1].replace(/\s+/g, ' ').trim();
    }

    data = this.normalize(data);
    const analysis = this.computeAts(data, resumeText, jobDescription);
    return { data, analysis };
  }

  async generate(
    data: ResumeData,
    jobDescription?: string,
    profession?: string,
    templateId?: string,
  ): Promise<{
    resumeText: string;
    data: ResumeData;
    analysis: AtsAnalysis;
    template: ResumeTemplate;
  }> {
    const template =
      TEMPLATES.find((t) => t.id === templateId) ||
      (profession ? this.suggestTemplate(profession) : this.suggestTemplate('other'));

    const safeData = this.normalize(data);
    let enhanced: ResumeData = safeData;
    try {
      const prompt = this.promptTemplate.render('resume-generate', {
        data: JSON.stringify(safeData, null, 2),
        jobDescription,
        profession,
      });
      const result = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.3, maxTokens: 6000 },
      );
      const parsed = this.extractJson(result);
      enhanced = parsed ? this.mergeLocked(safeData, parsed) : safeData;
    } catch {
      enhanced = safeData;
    }

    enhanced = this.normalize(enhanced);
    const resumeText = this.renderPlainText(enhanced);
    const analysis = this.computeAts(enhanced, resumeText, jobDescription);
    return { resumeText, data: enhanced, analysis, template };
  }

  async coverLetter(
    data: ResumeData,
    jobDescription: string,
    tone: 'professional' | 'friendly' | 'concise' = 'professional',
  ): Promise<{ letter: string }> {
    try {
      const prompt = this.promptTemplate.render('resume-cover-letter', {
        data: JSON.stringify(data, null, 2),
        jobDescription,
        tone,
      });
      const raw = await this.llm.chat(
        [{ role: 'user', content: prompt }],
        undefined,
        { temperature: 0.5 },
      );
      const letter = this.cleanCoverLetter(raw, data);
      return { letter };
    } catch {
      const name = data.personal?.fullName || 'Candidate';
      return {
        letter: `Dear Hiring Manager,\n\nI am writing to express my interest in the role described. My background aligns with your requirements and I would welcome the opportunity to contribute.\n\nSincerely,\n${name}\n\n(LLM unavailable — install Ollama for AI-generated cover letters.)`,
      };
    }
  }

  renderPlainText(input: ResumeData): string {
    const data = this.normalize(input);
    const lines: string[] = [];
    const p = data.personal || {};
    if (p.fullName) lines.push(p.fullName.toUpperCase());
    const contact = [p.email, p.phone, p.location, p.linkedin, p.github, p.website]
      .filter(Boolean)
      .join(' | ');
    if (contact) lines.push(contact);
    lines.push('');

    if (data.summary) {
      lines.push('SUMMARY');
      lines.push(data.summary);
      lines.push('');
    }

    if (data.skills?.length) {
      lines.push('SKILLS');
      lines.push(data.skills.join(', '));
      lines.push('');
    }

    if (data.experience?.length) {
      lines.push('EXPERIENCE');
      for (const e of data.experience) {
        const header = [e.title, e.company, e.location].filter(Boolean).join(' — ');
        const dates = [e.startDate, e.endDate].filter(Boolean).join(' – ');
        lines.push(header + (dates ? `  (${dates})` : ''));
        for (const b of e.bullets || []) lines.push(`- ${b}`);
        lines.push('');
      }
    }

    if (data.education?.length) {
      lines.push('EDUCATION');
      for (const ed of data.education) {
        const header = [ed.degree, ed.school, ed.location].filter(Boolean).join(' — ');
        const dates = [ed.startDate, ed.endDate].filter(Boolean).join(' – ');
        lines.push(header + (dates ? `  (${dates})` : ''));
        if (ed.gpa) lines.push(`GPA: ${ed.gpa}`);
      }
      lines.push('');
    }

    if (data.certifications?.length) {
      lines.push('CERTIFICATIONS');
      for (const c of data.certifications) {
        lines.push([c.name, c.issuer, c.date].filter(Boolean).join(' — '));
      }
      lines.push('');
    }

    if (data.projects?.length) {
      lines.push('PROJECTS');
      for (const pr of data.projects) {
        const header = [pr.name, pr.role].filter(Boolean).join(' — ');
        if (header) lines.push(header);
        if (pr.tech?.length) lines.push(`Tech: ${pr.tech.join(', ')}`);
        if (pr.description) lines.push(pr.description);
        for (const b of pr.bullets || []) lines.push(`- ${b}`);
        if (pr.link) lines.push(pr.link);
        lines.push('');
      }
    }

    if (data.languages?.length) {
      lines.push('LANGUAGES');
      lines.push(
        data.languages.map((l) => (l.level ? `${l.name} (${l.level})` : l.name)).join(', '),
      );
      lines.push('');
    }

    if (data.hobbies?.length) {
      lines.push('HOBBIES');
      lines.push(data.hobbies.join(', '));
    }

    return lines.join('\n').trim();
  }

  /**
   * Polished, ATS-safe HTML suitable for browser print-to-PDF.
   * Mirrors the styling of the reference template: single-column, strong
   * section dividers, categorized skills, readable spacing, **bold** highlights.
   */
  renderHtml(input: ResumeData): string {
    const data = this.normalize(input);
    const esc = (s: unknown): string =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    // Convert **bold** markers to <b>
    const bold = (s: unknown): string =>
      esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

    const p = data.personal || {};
    const contactParts = [p.email, p.phone, p.location].filter(Boolean).map(esc);
    const linkParts = [p.linkedin, p.github, p.website].filter(Boolean).map(esc);

    const sections: string[] = [];

    if (data.summary) {
      sections.push(
        `<section><h2>Professional Summary</h2><p>${bold(data.summary)}</p></section>`,
      );
    }

    if (data.skills?.length) {
      const categories = this.categorizeSkills(data.skills);
      const body = categories
        .map(
          ([label, vals]) =>
            `<div class="skill-row"><span class="skill-label">${esc(label)}</span><span class="skill-sep">:</span><span class="skill-vals">${esc(vals.join(', '))}</span></div>`,
        )
        .join('');
      sections.push(`<section><h2>Technical Skills</h2>${body}</section>`);
    }

    if (data.experience?.length) {
      const items = data.experience
        .map((e) => {
          const header = [e.title, e.company].filter(Boolean).map(esc).join(' — ');
          const dates = [e.startDate, e.endDate].filter(Boolean).map(esc).join(' – ');
          const meta = e.location ? esc(e.location) : '';
          const bullets = (e.bullets || [])
            .map((b) => `<li>${bold(b)}</li>`)
            .join('');
          return `<div class="item">
            <div class="row"><span class="bold">${header}</span><span class="dates">${dates}</span></div>
            ${meta ? `<div class="meta">${meta}</div>` : ''}
            ${bullets ? `<ul>${bullets}</ul>` : ''}
          </div>`;
        })
        .join('');
      sections.push(`<section><h2>Experience</h2>${items}</section>`);
    }

    if (data.projects?.length) {
      const items = data.projects
        .map((pr) => {
          const header = [pr.name, pr.role].filter(Boolean).map(esc).join(' — ');
          const tech = pr.tech?.length
            ? `<div class="meta">Tech Stack: ${pr.tech.map(esc).join(', ')}</div>`
            : '';
          const desc = pr.description ? `<p>${bold(pr.description)}</p>` : '';
          const bullets = (pr.bullets || [])
            .map((b) => `<li>${bold(b)}</li>`)
            .join('');
          const link = pr.link
            ? `<div class="meta"><a href="${esc(pr.link)}">${esc(pr.link)}</a></div>`
            : '';
          return `<div class="item">
            <div class="row"><span class="bold">${header}</span></div>
            ${tech}
            ${desc}
            ${bullets ? `<ul>${bullets}</ul>` : ''}
            ${link}
          </div>`;
        })
        .join('');
      sections.push(`<section><h2>Projects</h2>${items}</section>`);
    }

    if (data.education?.length) {
      const items = data.education
        .map((ed) => {
          const header = [ed.degree, ed.school].filter(Boolean).map(esc).join(' — ');
          const dates = [ed.startDate, ed.endDate].filter(Boolean).map(esc).join(' – ');
          const meta = [ed.location, ed.gpa ? `GPA: ${ed.gpa}` : ''].filter(Boolean).map(esc).join(' • ');
          return `<div class="item">
            <div class="row"><span class="bold">${header}</span><span class="dates">${dates}</span></div>
            ${meta ? `<div class="meta">${meta}</div>` : ''}
          </div>`;
        })
        .join('');
      sections.push(`<section><h2>Education</h2>${items}</section>`);
    }

    if (data.certifications?.length) {
      const items = data.certifications
        .map(
          (c) =>
            `<li>${[c.name, c.issuer, c.date].filter(Boolean).map(esc).join(' — ')}</li>`,
        )
        .join('');
      sections.push(`<section><h2>Certifications</h2><ul>${items}</ul></section>`);
    }

    if (data.languages?.length) {
      sections.push(
        `<section><h2>Languages</h2><p>${data.languages
          .map((l) => esc(l.level ? `${l.name} (${l.level})` : l.name))
          .join(' &nbsp;•&nbsp; ')}</p></section>`,
      );
    }

    if (data.hobbies?.length) {
      sections.push(
        `<section><h2>Interests</h2><p>${data.hobbies.map(esc).join(' &nbsp;•&nbsp; ')}</p></section>`,
      );
    }

    return `<!doctype html>
<html><head><meta charset="utf-8"><title>${esc(p.fullName || 'Resume')}</title>
<style>
  @page { size: Letter; margin: 0.5in 0.6in; }
  * { box-sizing: border-box; }
  body { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 9.8pt; line-height: 1.45; color: #1a1a1a; margin: 0; }
  header { text-align: center; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 2px solid #222; }
  header h1 { margin: 0 0 5px; font-size: 21pt; letter-spacing: 1.6px; font-weight: 700; }
  header .line { margin: 2px 0; font-size: 9.3pt; color: #444; line-height: 1.45; }
  section { margin-top: 10px; }
  h2 { font-size: 10.8pt; letter-spacing: 1.2px; text-transform: uppercase; border-bottom: 1px solid #888; padding-bottom: 2px; margin: 0 0 7px; font-weight: 700; }
  p { margin: 4px 0; line-height: 1.5; }
  ul { margin: 4px 0 6px 17px; padding: 0; }
  li { margin-bottom: 3px; line-height: 1.45; }
  b { font-weight: 700; color: #000; }
  a { color: #1a1a1a; text-decoration: none; }
  .item { margin-bottom: 8px; }
  .row { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
  .bold { font-weight: 700; }
  .meta { font-style: italic; color: #555; font-size: 9.3pt; margin-bottom: 2px; }
  .dates { color: #555; font-size: 9.3pt; white-space: nowrap; font-style: italic; }
  .skills { font-size: 9.5pt; line-height: 1.55; }
  .skill-row { display: flex; gap: 6px; margin-bottom: 4px; font-size: 9.5pt; line-height: 1.45; }
  .skill-label { font-weight: 700; min-width: 172px; }
  .skill-sep { font-weight: 700; }
  .skill-vals { flex: 1; }
  @media print { body { -webkit-print-color-adjust: exact; } }
</style></head>
<body>
  <header>
    <h1>${esc((p.fullName || '').toUpperCase())}</h1>
    ${contactParts.length ? `<div class="line">${contactParts.join(' • ')}</div>` : ''}
    ${linkParts.length ? `<div class="line">${linkParts.join(' • ')}</div>` : ''}
  </header>
  ${sections.join('\n')}
</body></html>`;
  }

  renderDocxXml(data: ResumeData): string {
    // Minimal flat-OPC Word document (Word can open .docx via this single-file form
    // OR consumers can treat this as plain text). For simplicity we emit a
    // simple WordprocessingML document the client can save as .docx.
    const text = this.renderPlainText(data);
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const paragraphs = escaped
      .split('\n')
      .map((line) => `<w:p><w:r><w:t xml:space="preserve">${line}</w:t></w:r></w:p>`)
      .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`;
  }

  computeAts(data: ResumeData, resumeText: string, jobDescription?: string): AtsAnalysis {
    const gaps: string[] = [];
    const weakPoints: string[] = [];
    const missingSections: string[] = [];
    const suggestions: string[] = [];
    let score = 100;

    for (const section of REQUIRED_SECTIONS) {
      const val = (data as Record<string, unknown>)[section];
      const empty =
        !val ||
        (Array.isArray(val) && val.length === 0) ||
        (typeof val === 'object' && Object.keys(val as object).length === 0);
      if (empty) {
        missingSections.push(section);
        score -= 12;
      }
    }

    if (data.summary && data.summary.length < 60) {
      weakPoints.push('Summary is too short (< 60 chars).');
      score -= 5;
    }
    if ((data.skills?.length || 0) < 6) {
      weakPoints.push('Fewer than 6 skills listed.');
      score -= 5;
    }
    if (data.experience) {
      for (const e of data.experience) {
        if (!e.bullets || e.bullets.length === 0) {
          weakPoints.push(`Experience "${e.title || e.company || 'entry'}" has no bullet points.`);
          score -= 3;
        } else {
          const hasMetric = e.bullets.some((b) => /\d/.test(b));
          if (!hasMetric) {
            gaps.push(`Experience at ${e.company || 'a role'} lacks quantified achievements.`);
            score -= 2;
          }
          const weakVerbs = /(responsible for|worked on|helped with|assisted)/i;
          if (e.bullets.some((b) => weakVerbs.test(b))) {
            suggestions.push(
              `Replace weak verbs (responsible for, worked on) in ${e.company || 'a role'} with action verbs (led, built, shipped, reduced).`,
            );
            score -= 2;
          }
        }
      }
    }

    // Formatting checks on raw text
    if (/[│┃┆┇┊┋]/.test(resumeText)) {
      gaps.push('Resume contains table/box-drawing characters that confuse ATS parsers.');
      score -= 5;
    }
    if (resumeText.length > 8000) {
      suggestions.push('Resume is very long — aim for 1–2 pages.');
    }

    let keywordMatch: AtsAnalysis['keywordMatch'] | undefined;
    if (jobDescription) {
      const keywords = this.extractKeywords(jobDescription);
      const haystack = resumeText.toLowerCase();
      const matched: string[] = [];
      const missing: string[] = [];
      for (const kw of keywords) {
        if (haystack.includes(kw.toLowerCase())) matched.push(kw);
        else missing.push(kw);
      }
      keywordMatch = { matched, missing };
      const ratio = keywords.length ? matched.length / keywords.length : 1;
      // Blend keyword coverage into score
      score = Math.round(score * 0.6 + ratio * 100 * 0.4);
      if (missing.length) {
        suggestions.push(
          `Add these job-specific keywords where truthful: ${missing.slice(0, 10).join(', ')}.`,
        );
      }
    }

    score = Math.max(0, Math.min(100, score));
    return { score, gaps, weakPoints, missingSections, keywordMatch, suggestions };
  }

  /**
   * Normalize LLM output into the canonical schema. LLMs often return
   * skills as [{name, level}] or as a comma-string — coerce to string[].
   */
  private cleanCoverLetter(raw: string, data: ResumeData): string {
    let text = raw.trim();
    // Strip ```lang ... ``` fences
    const fence = text.match(/^```[\w]*\s*\n?([\s\S]*?)\n?```$/);
    if (fence) text = fence[1].trim();
    // Drop any line consisting entirely of a [bracketed] placeholder
    text = text
      .split('\n')
      .filter((line) => {
        const t = line.trim();
        if (!t) return true;
        // Line is only placeholders / whitespace / punctuation
        return !/^(?:\[[^\]]*\]\s*[,;\-]?\s*)+$/.test(t);
      })
      .join('\n');
    // Remove inline bracketed placeholders
    text = text.replace(/\[[^\]\n]{1,60}\]/g, '').replace(/[ \t]{2,}/g, ' ');
    // Collapse 3+ blank lines
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    // Ensure signoff with real name
    const name = data.personal?.fullName;
    if (name && !new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(text.slice(-200))) {
      text = text.replace(/\s*Sincerely,?\s*$/i, '').trim();
      text += `\n\nSincerely,\n${name}`;
    }
    return text;
  }

  private normalize(data: ResumeData): ResumeData {
    const d: ResumeData = { ...data };
    const rawSkills: unknown = (data as unknown as { skills?: unknown }).skills;
    if (Array.isArray(rawSkills)) {
      d.skills = rawSkills
        .map((s) => {
          if (typeof s === 'string') return s;
          if (s && typeof s === 'object') {
            const o = s as Record<string, unknown>;
            return (o.name || o.skill || o.title || '') as string;
          }
          return '';
        })
        .map((s) => String(s).trim())
        .filter(Boolean);
    } else if (typeof rawSkills === 'string') {
      d.skills = (rawSkills as string)
        .split(/[,\n|•]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (Array.isArray(data.projects)) {
      d.projects = data.projects.map((p) => {
        const rawTech = (p as unknown as { tech?: unknown }).tech;
        let tech: string[] | undefined;
        if (Array.isArray(rawTech)) {
          tech = rawTech
            .map((t) => {
              if (typeof t === 'string') return t;
              if (t && typeof t === 'object') {
                const o = t as Record<string, unknown>;
                return (o.name || o.tech || '') as string;
              }
              return '';
            })
            .map((t) => String(t).trim())
            .filter(Boolean);
        } else if (typeof rawTech === 'string') {
          tech = (rawTech as string).split(/[,|]/).map((s) => s.trim()).filter(Boolean);
        }
        return { ...p, tech };
      });
    }
    if (Array.isArray(data.hobbies)) {
      d.hobbies = data.hobbies
        .map((h) => (typeof h === 'string' ? h : (h as { name?: string })?.name || ''))
        .filter(Boolean);
    }
    return d;
  }

  /**
   * Preserve ground-truth fields (employer, school, dates, titles) from the
   * original data even if the LLM tried to rewrite them.
   */
  private mergeLocked(original: ResumeData, enhanced: ResumeData): ResumeData {
    const out: ResumeData = { ...enhanced };
    out.personal = { ...enhanced.personal, ...original.personal };
    if (original.experience && enhanced.experience) {
      out.experience = original.experience.map((orig, i) => {
        const e = enhanced.experience?.[i] || {};
        return {
          ...e,
          title: orig.title || e.title,
          company: orig.company || e.company,
          location: orig.location || e.location,
          startDate: orig.startDate || e.startDate,
          endDate: orig.endDate || e.endDate,
          bullets: e.bullets && e.bullets.length ? e.bullets : orig.bullets,
        };
      });
    }
    if (original.projects && enhanced.projects) {
      out.projects = original.projects.map((orig, i) => {
        const p = enhanced.projects?.[i] || {};
        return {
          ...p,
          name: orig.name || p.name,
          role: orig.role || p.role,
          link: orig.link || p.link,
          tech: p.tech && p.tech.length ? p.tech : orig.tech,
          bullets: p.bullets && p.bullets.length ? p.bullets : orig.bullets,
        };
      });
    }
    if (original.education && enhanced.education) {
      out.education = original.education.map((orig, i) => ({
        ...(enhanced.education?.[i] || {}),
        degree: orig.degree || enhanced.education?.[i]?.degree,
        school: orig.school || enhanced.education?.[i]?.school,
        startDate: orig.startDate || enhanced.education?.[i]?.startDate,
        endDate: orig.endDate || enhanced.education?.[i]?.endDate,
      }));
    }
    return out;
  }

  /**
   * Bucket flat skill list into labeled categories in a fixed display order.
   * - If the input already looks categorized ("Label: a, b, c"), preserve it.
   * - Otherwise match each skill against a curated dictionary per category.
   * - Unknown skills fall under "Other".
   */
  private categorizeSkills(skills: string[]): Array<[string, string[]]> {
    // Pre-categorized input passthrough
    const preCategorized = skills.filter((s) => /:/.test(s));
    if (preCategorized.length >= Math.ceil(skills.length * 0.6)) {
      const groups: Array<[string, string[]]> = [];
      for (const s of skills) {
        const idx = s.indexOf(':');
        if (idx === -1) continue;
        const label = s.slice(0, idx).trim();
        const vals = s
          .slice(idx + 1)
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
        groups.push([label, vals]);
      }
      return groups;
    }

    // Curated dictionary — order defines display order
    const dict: Array<[string, string[]]> = [
      ['Languages', ['javascript', 'typescript', 'python', 'java', 'c', 'c++', 'c#', 'go', 'golang', 'rust', 'ruby', 'php', 'swift', 'kotlin', 'dart', 'scala', 'r', 'bash', 'shell', 'sql']],
      ['Frontend', ['react', 'react.js', 'reactjs', 'next', 'next.js', 'nextjs', 'vue', 'vue.js', 'angular', 'svelte', 'react native', 'redux', 'zustand', 'tanstack query', 'tailwind', 'tailwind css', 'shadcn', 'shadcn/ui', 'bootstrap', 'material ui', 'mui', 'chakra', 'electron', 'electron.js', 'html', 'css', 'sass', 'scss']],
      ['Backend', ['node', 'node.js', 'nodejs', 'express', 'express.js', 'nestjs', 'nest.js', 'fastify', 'django', 'drf', 'django rest framework', 'flask', 'fastapi', 'spring', 'spring boot', 'rails', 'laravel', 'graphql', 'grpc']],
      ['Databases', ['mongodb', 'postgresql', 'postgres', 'mysql', 'sqlite', 'pgvector', 'dynamodb', 'cassandra', 'elasticsearch', 'firestore', 'neo4j', 'mariadb', 'prisma']],
      ['Architecture', ['microservices', 'rest api', 'rest', 'mvc', 'multi-tenant systems', 'multi-tenant', 'monorepo', 'turborepo', 'event-driven', 'cqrs', 'ddd', 'clean architecture', 'serverless']],
      ['Integrations', ['meta graph api', 'facebook lead ads api', 'facebook lead ads', 'instagram api', 'whatsapp business api', 'whatsapp', 'webhooks', 'webhook', 'lead delivery pipelines', 'lead delivery', 'stripe', 'paypal', 'razorpay', 'twilio', 'sendgrid', 'oauth']],
      ['AI / ML', ['ollama', 'ollama (local llms)', 'rag', 'rag pipelines', 'prompt engineering', 'tree-sitter', 'langchain', 'llama', 'openai', 'tensorflow', 'pytorch', 'scikit-learn', 'hugging face', 'transformers']],
      ['DevOps & Tools', ['redis', 'docker', 'kubernetes', 'k8s', 'git', 'github', 'gitlab', 'ci/cd', 'jenkins', 'github actions', 'aws', 'gcp', 'azure', 'terraform', 'ansible', 'nginx', 'kafka', 'rabbitmq', 'bullmq', 'firebase', 'postman', 'linux', 'vercel', 'netlify']],
      ['Authentication & Security', ['jwt', 'jwt auth', 'oauth (basic)', 'passport', 'auth0', 'keycloak', 'saml', 'rbac']],
      ['Methodologies', ['agile', 'scrum', 'agile / scrum', 'kanban', 'tdd', 'bdd', 'pair programming', 'cross-functional coordination', 'code review']],
    ];

    const assigned = new Set<string>();
    const buckets: Array<[string, string[]]> = dict.map(([label]) => [label, []]);
    const bucketByLabel = new Map<string, string[]>();
    for (const b of buckets) bucketByLabel.set(b[0], b[1]);

    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/\([^)]*\)/g, '') // strip parenthesized modifiers e.g. "Monorepo (Turborepo)" → "Monorepo "
        .replace(/[.\s/_-]+/g, '')
        .replace(/js$/, '');
    for (const raw of skills) {
      const name = raw.trim();
      if (!name) continue;
      const key = norm(name);
      if (assigned.has(key)) continue;
      let placed = false;
      for (const [label, keys] of dict) {
        if (keys.some((k) => norm(k) === key)) {
          bucketByLabel.get(label)!.push(name);
          assigned.add(key);
          placed = true;
          break;
        }
      }
      if (!placed) {
        if (!bucketByLabel.has('Other')) {
          bucketByLabel.set('Other', []);
          buckets.push(['Other', bucketByLabel.get('Other')!]);
        }
        bucketByLabel.get('Other')!.push(name);
      }
    }

    return buckets.filter(([, vals]) => vals.length > 0);
  }

  extractKeywords(jobDescription: string): string[] {
    const stop = new Set([
      'the','and','for','with','you','are','our','will','have','has','this','that','from','your','all','any','who','what','when','where','how','why','but','not','can','use','using','about','into','per','etc','work','role','team','job','required','requirements','preferred','experience','years','year','strong','ability','able','able','must','should','plus','across','within','upon','under','over','also','more','than','them','their','they','its','been','being','such','other','including','include','includes',
    ]);
    const clean = (s: string) => s.replace(/^[^\w]+|[^\w+#]+$/g, '');
    const tokens = jobDescription
      .toLowerCase()
      .replace(/[^a-z0-9+#/ \-]/g, ' ')
      .split(/\s+/)
      .map(clean)
      .filter((t) => t.length > 2 && !stop.has(t));
    const freq = new Map<string, number>();
    for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
    // Also capture multi-word capitalized phrases from original
    const phrases = jobDescription.match(/\b[A-Z][A-Za-z+#]*(?:\s+[A-Z][A-Za-z+#]*){0,2}\b/g) || [];
    for (const p of phrases) {
      const cleaned = clean(p);
      if (cleaned.length > 2) freq.set(cleaned, (freq.get(cleaned) || 0) + 2);
    }
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([t]) => t);
  }

  private extractJson(response: string): ResumeData | null {
    // Prefer fenced JSON block
    const fenced = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    const raw = fenced ? fenced[1] : response;
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start === -1 || end === -1) return null;
    try {
      return JSON.parse(raw.substring(start, end + 1));
    } catch {
      return null;
    }
  }

  private fallbackParse(text: string): ResumeData {
    const data: ResumeData = {};
    const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    const phoneMatch = text.match(/(\+?\d[\d\s\-().]{7,}\d)/);
    const linkedinMatch = text.match(/(https?:\/\/)?(www\.)?linkedin\.com\/in\/[\w-]+/i);
    const githubMatch = text.match(/(https?:\/\/)?(www\.)?github\.com\/[\w-]+/i);
    const firstLine = text.split('\n').map((l) => l.trim()).find(Boolean) || '';

    data.personal = {
      fullName: /^[A-Z][a-z]+(\s+[A-Z][a-z]+)+$/.test(firstLine) ? firstLine : undefined,
      email: emailMatch?.[0],
      phone: phoneMatch?.[0],
      linkedin: linkedinMatch?.[0],
      github: githubMatch?.[0],
    };

    // Naive skills extraction — look for SKILLS section
    const skillsSection = text.match(/skills[:\n]([\s\S]{0,500})/i);
    if (skillsSection) {
      data.skills = skillsSection[1]
        .split(/[,\n•·|]/)
        .map((s) => s.trim())
        .filter((s) => s && s.length < 40)
        .slice(0, 20);
    }

    return data;
  }
}
