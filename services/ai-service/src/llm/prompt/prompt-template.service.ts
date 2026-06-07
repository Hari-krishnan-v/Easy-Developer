import { Injectable } from '@nestjs/common';
import * as Handlebars from 'handlebars';

@Injectable()
export class PromptTemplateService {
  private readonly templates = new Map<string, HandlebarsTemplateDelegate>();

  private readonly builtInTemplates: Record<string, string> = {
    'chat-system': `You are Easy Developer, an AI coding assistant running entirely on local infrastructure. You are helpful, concise, and focused on writing correct code.

{{#if context}}
## Context
{{context}}
{{/if}}

{{#if userPreferences}}
## User Preferences
{{userPreferences}}
{{/if}}`,

    'api-to-interface': `Convert the following JSON to {{language}} type definitions/interfaces.
Use proper naming conventions for {{language}}.
Root type name: {{rootName}}

JSON:
\`\`\`json
{{jsonInput}}
\`\`\`

Generate clean, well-typed {{language}} interfaces. Only output the code, no explanations.`,

    'code-convert': `Convert the following {{fromLanguage}} code to idiomatic {{toLanguage}}.
Preserve the logic and structure. Use {{toLanguage}} conventions and best practices.

Source ({{fromLanguage}}):
\`\`\`{{fromLanguage}}
{{code}}
\`\`\`

Output only the converted {{toLanguage}} code.`,

    'error-debug': `Analyze the following error and provide a diagnosis.

Error:
\`\`\`
{{error}}
\`\`\`
{{#if stackTrace}}
Stack Trace:
\`\`\`
{{stackTrace}}
\`\`\`
{{/if}}
{{#if code}}
Related Code ({{language}}):
\`\`\`{{language}}
{{code}}
\`\`\`
{{/if}}

Provide:
1. **Root Cause**: What's causing this error
2. **Explanation**: Why this happens
3. **Fix**: How to fix it
{{#if code}}4. **Fixed Code**: The corrected code{{/if}}`,

    'snippet-generate': `Generate a {{language}} code snippet for: {{description}}
{{#if framework}}Framework: {{framework}}{{/if}}

Requirements:
- Clean, production-ready code
- Include brief inline comments
- Follow {{language}} best practices

Output only the code.`,

    'resume-parse': `Extract a structured resume from the text below. Return ONLY a JSON object (no prose, no markdown) with this shape:
{
  "personal": { "fullName", "email", "phone", "location", "linkedin", "github", "website" },
  "summary": "",
  "skills": [],
  "experience": [{ "title", "company", "location", "startDate", "endDate", "bullets": [] }],
  "education": [{ "degree", "school", "location", "startDate", "endDate", "gpa" }],
  "certifications": [{ "name", "issuer", "date" }],
  "projects": [{ "name", "role", "description", "tech": [], "link", "bullets": [] }],
  "languages": [{ "name", "level" }],
  "hobbies": []
}
{{#if profession}}Target profession: {{profession}}.{{/if}}

CRITICAL extraction rules — follow strictly:
- For EVERY experience entry, capture EVERY bullet point / line under that role in the "bullets" array. Do NOT summarize, merge, rewrite, paraphrase, or drop any bullets. Copy them VERBATIM.
- For EVERY project, capture EVERY bullet point / line under that project in the "bullets" array. Same rule — no summarizing, no truncation, verbatim copy.
- If the source resume has 6 bullets under a role, the output MUST have 6 bullets. If it has 4, output 4. Count them.
- A "bullet" is any line that begins with a dash, bullet character (•, *, -, ·), or that is clearly a separate achievement line under a role/project heading.
- If a project has a one-line summary, put it in "description"; all additional bullet lines go into "bullets".
- Tech stacks listed like "Tech Stack: X, Y, Z" go into the "tech" array, NOT bullets.
- Do not invent bullets that are not in the source.

Resume text:
"""
{{resumeText}}
"""

Return the JSON object only.`,

    'resume-generate': `You are an expert ATS resume writer. Rewrite the provided resume data to be 100% ATS-optimized{{#if profession}} for a {{profession}} role{{/if}}{{#if jobDescription}} tailored to this job description:

JOB DESCRIPTION:
"""
{{jobDescription}}
"""
{{/if}}

Rules:
- NEVER change job titles, company names, employer names, school names, degree names, dates, or locations. Copy them VERBATIM from input.
- Only rewrite: summary text and experience bullet points.
- Use strong action verbs (Led, Built, Shipped, Reduced, Architected...)
- Quantify achievements with metrics (%, $, #) where plausible and grounded in the original bullets
- Mirror relevant keywords from the job description where truthful
- Rewrite the summary to target the role
- Keep bullets tight (<= 2 lines)
- "skills" MUST be a JSON array of STRINGS, e.g. ["React","Node.js"], NOT objects.
- DO NOT invent employers, degrees, or dates.

Input resume data:
\`\`\`json
{{data}}
\`\`\`

Return ONLY the enhanced resume as a JSON object in the exact same schema. No commentary.`,

    'resume-cover-letter': `Write a {{tone}} cover letter for the candidate below, tailored to the job description. 3–4 short paragraphs. Address "Dear Hiring Manager".

STRICT RULES:
- Use the candidate's real name from the JSON data.
- DO NOT use any bracketed placeholders like [Company Name], [Your Name], [Position], [Date], [Your Contact]. If a fact is missing, omit it.
- Sign off with only the candidate's real name (no "[Your...]" lines).
- Do not invent a company name — refer to it as "your team" or "your company" if unknown.

CANDIDATE:
\`\`\`json
{{data}}
\`\`\`

JOB DESCRIPTION:
"""
{{jobDescription}}
"""

Return the cover letter text only.`,

    'rag-query': `Answer the question using the provided context. If the context doesn't contain enough information, say so.

## Context
{{#each chunks}}
### Source: {{this.title}} ({{this.pageUrl}})
{{this.content}}

{{/each}}

## Question
{{query}}

Provide a clear, accurate answer with citations to the source documents.`,
  };

  constructor() {
    for (const [name, template] of Object.entries(this.builtInTemplates)) {
      this.templates.set(name, Handlebars.compile(template));
    }
  }

  render(templateName: string, variables: Record<string, unknown>): string {
    const template = this.templates.get(templateName);
    if (!template) {
      throw new Error(`Template "${templateName}" not found`);
    }
    return template(variables);
  }

  registerTemplate(name: string, templateString: string): void {
    this.templates.set(name, Handlebars.compile(templateString));
  }

  listTemplates(): string[] {
    return Array.from(this.templates.keys());
  }
}
