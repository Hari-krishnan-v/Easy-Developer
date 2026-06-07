import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { LlmService } from '../../llm/llm.service';
import { executeReadOnly } from './drivers';
import type {
  ColumnMeta,
  Dialect,
  ExplainAnalyzeDto,
  ExplainAnalyzeResult,
  ExplainIssue,
  ExplainSuggestion,
  FormatDto,
  FormatResult,
  MigrationDiffDto,
  MigrationDiffResult,
  NlToSqlDto,
  NlToSqlResult,
  RunQueryDto,
  RunQueryResult,
  SchemaToMermaidDto,
  SchemaToMermaidResult,
  SqlToCodeDto,
  SqlToCodeResult,
  TableMeta,
} from './sql-studio.types';

/* eslint-disable @typescript-eslint/no-var-requires */

@Injectable()
export class SqlStudioService {
  private readonly logger = new Logger(SqlStudioService.name);

  constructor(private readonly llm: LlmService) {}

  // ─── NL → SQL ───────────────────────────────────────────────────

  async nlToSql(dto: NlToSqlDto): Promise<NlToSqlResult> {
    if (!dto.prompt?.trim()) throw new BadRequestException('prompt is required');
    const warnings: string[] = [];
    const system =
      `You are a SQL expert. Generate a single ${dto.dialect} SQL query for the user's question. ` +
      `Return ONLY valid JSON: {"sql": "...", "explanation": "..."}. Do not wrap in markdown.`;
    const user =
      `Schema (may be empty):\n${dto.schema || '(none)'}\n\n` +
      `Question: ${dto.prompt}\n\nReturn JSON only.`;
    try {
      const raw = await this.llm.chat(
        [{ role: 'user', content: user }],
        system,
        { temperature: 0.2, maxTokens: 1500 },
      );
      const parsed = extractJson(raw);
      if (parsed && typeof parsed.sql === 'string') {
        return {
          sql: stripFences(parsed.sql).trim(),
          explanation: String(parsed.explanation || ''),
          warnings,
        };
      }
      warnings.push('LLM did not return JSON; returning raw output.');
      return { sql: stripFences(raw).trim(), explanation: '', warnings };
    } catch (err) {
      warnings.push(`LLM unavailable: ${(err as Error).message}`);
      return {
        sql: `-- unable to generate SQL for: ${dto.prompt}`,
        explanation: '',
        warnings,
      };
    }
  }

  // ─── Format ─────────────────────────────────────────────────────

  format(dto: FormatDto): FormatResult {
    if (!dto.sql) return { sql: '' };
    try {
      const { format } = require('sql-formatter');
      const language =
        dto.dialect === 'postgres'
          ? 'postgresql'
          : dto.dialect === 'mssql'
            ? 'transactsql'
            : dto.dialect;
      const out = format(dto.sql, {
        language,
        keywordCase: dto.keywordCase ?? 'upper',
        tabWidth: dto.indent ?? 2,
      });
      return { sql: out };
    } catch (err) {
      this.logger.warn(`sql-formatter unavailable: ${(err as Error).message}`);
      // Rule-based minimal fallback
      return { sql: dto.sql.replace(/\s+/g, ' ').trim() };
    }
  }

  // ─── EXPLAIN Analyzer ───────────────────────────────────────────

  async analyzeExplain(dto: ExplainAnalyzeDto): Promise<ExplainAnalyzeResult> {
    if (!dto.plan?.trim()) throw new BadRequestException('plan is required');
    const issues: ExplainIssue[] = [];
    const suggestions: ExplainSuggestion[] = [];
    const plan = dto.plan;

    if (/Seq Scan|full table scan|type:\s*ALL/i.test(plan)) {
      issues.push({
        severity: 'high',
        title: 'Sequential / full table scan detected',
        detail:
          'The planner is scanning all rows of a table. Add a covering index on the filtered or joined columns.',
      });
      suggestions.push({
        text: 'Add an index on the filtered columns to eliminate the scan.',
        sql: '-- CREATE INDEX idx_example ON table_name (column_name);',
      });
    }
    if (/Nested Loop/i.test(plan) && /rows=\d{5,}/i.test(plan)) {
      issues.push({
        severity: 'medium',
        title: 'Nested loop over a large rowset',
        detail:
          'Nested loops become expensive when the outer side is large. Consider an index on the join key so the planner can switch to a hash or merge join.',
      });
    }
    if (/\bSort\b/i.test(plan)) {
      issues.push({
        severity: 'low',
        title: 'Expensive sort operation',
        detail:
          'Adding an index that matches the ORDER BY clause can eliminate the sort step.',
      });
    }
    if (/temporary/i.test(plan)) {
      issues.push({
        severity: 'medium',
        title: 'Temporary table spill',
        detail: 'Query is spilling to a temp table — consider reducing result width or adding indexes.',
      });
    }

    try {
      const system =
        `You are a database performance engineer. Analyze the ${dto.dialect} EXPLAIN plan and return ONLY JSON: ` +
        `{"issues":[{"severity":"low|medium|high","title":"...","detail":"..."}],"suggestions":[{"text":"...","sql":"..."}]}.`;
      const user =
        `Schema:\n${dto.schema || '(none)'}\n\nEXPLAIN plan:\n${plan}`;
      const raw = await this.llm.chat(
        [{ role: 'user', content: user }],
        system,
        { temperature: 0.2, maxTokens: 1500 },
      );
      const parsed = extractJson(raw);
      if (parsed) {
        if (Array.isArray(parsed.issues)) issues.push(...parsed.issues);
        if (Array.isArray(parsed.suggestions)) suggestions.push(...parsed.suggestions);
      }
    } catch {
      /* rule-based results still returned */
    }

    return { issues, suggestions };
  }

  // ─── Schema → ER Diagram ────────────────────────────────────────

  schemaToMermaid(dto: SchemaToMermaidDto): SchemaToMermaidResult {
    if (!dto.schema?.trim()) throw new BadRequestException('schema is required');
    const tables =
      dto.kind === 'prisma' ? parsePrismaSchema(dto.schema) : parseSqlDdl(dto.schema);
    const lines: string[] = ['erDiagram'];
    for (const t of tables) {
      lines.push(`  ${t.name} {`);
      for (const c of t.columns) {
        const tag = c.pk ? ' PK' : c.fk ? ' FK' : '';
        lines.push(`    ${sanitizeType(c.type)} ${c.name}${tag}`);
      }
      lines.push('  }');
    }
    for (const t of tables) {
      for (const c of t.columns) {
        if (c.fk) {
          lines.push(`  ${t.name} }o--|| ${c.fk.table} : "${c.name}"`);
        }
      }
    }
    return { mermaid: lines.join('\n'), tables };
  }

  // ─── Migration Diff ─────────────────────────────────────────────

  async migrationDiff(dto: MigrationDiffDto): Promise<MigrationDiffResult> {
    const oldT = parseSqlDdl(dto.oldSchema || '');
    const newT = parseSqlDdl(dto.newSchema || '');
    const summary: string[] = [];
    const stmts: string[] = [];
    const oldMap = new Map(oldT.map((t) => [t.name, t]));
    const newMap = new Map(newT.map((t) => [t.name, t]));

    for (const [name, t] of newMap) {
      const prev = oldMap.get(name);
      if (!prev) {
        summary.push(`CREATE TABLE ${name}`);
        stmts.push(regenerateCreate(t));
        continue;
      }
      const prevCols = new Map(prev.columns.map((c) => [c.name, c]));
      for (const col of t.columns) {
        if (!prevCols.has(col.name)) {
          summary.push(`ADD COLUMN ${name}.${col.name}`);
          stmts.push(`ALTER TABLE ${name} ADD COLUMN ${col.name} ${col.type};`);
        }
      }
      const newCols = new Set(t.columns.map((c) => c.name));
      for (const col of prev.columns) {
        if (!newCols.has(col.name)) {
          summary.push(`DROP COLUMN ${name}.${col.name}`);
          stmts.push(`ALTER TABLE ${name} DROP COLUMN ${col.name};`);
        }
      }
    }
    for (const [name] of oldMap) {
      if (!newMap.has(name)) {
        summary.push(`DROP TABLE ${name}`);
        stmts.push(`DROP TABLE ${name};`);
      }
    }

    let migration = stmts.join('\n');
    try {
      const system =
        `You are a SQL migration expert. Given two ${dto.dialect} schemas and a draft migration, ` +
        `improve it to be safe and idempotent. Return ONLY the final SQL, no commentary or fences.`;
      const user = `Old schema:\n${dto.oldSchema}\n\nNew schema:\n${dto.newSchema}\n\nDraft migration:\n${migration || '(empty)'}\n`;
      const raw = await this.llm.chat(
        [{ role: 'user', content: user }],
        system,
        { temperature: 0.1, maxTokens: 2000 },
      );
      const cleaned = stripFences(raw).trim();
      if (cleaned) migration = cleaned;
    } catch {
      /* keep rule-based draft */
    }
    return { migration, summary };
  }

  // ─── Safe Query Runner ──────────────────────────────────────────

  async runQuery(dto: RunQueryDto): Promise<RunQueryResult> {
    if (!dto.connectionUrl) throw new BadRequestException('connectionUrl is required');
    if (!dto.sql?.trim()) throw new BadRequestException('sql is required');

    if (dto.dialect === 'sqlite' && /^file:/i.test(dto.connectionUrl)) {
      throw new BadRequestException(
        'file: URLs are not allowed for sqlite; use an absolute file path.',
      );
    }

    // Statement allow-list via AST parse
    try {
      const { Parser } = require('node-sql-parser');
      const parser = new Parser();
      const parseDialect =
        dto.dialect === 'sqlite'
          ? 'mysql'
          : dto.dialect === 'mssql'
            ? 'transactsql'
            : dto.dialect === 'postgres'
              ? 'postgresql'
              : 'mysql';
      const ast = parser.astify(dto.sql, { database: parseDialect });
      const arr = Array.isArray(ast) ? ast : [ast];
      if (arr.length !== 1) {
        throw new BadRequestException('Only a single statement is allowed.');
      }
      if ((arr[0] as any)?.type !== 'select') {
        throw new BadRequestException('Only SELECT statements are allowed.');
      }
    } catch (err: any) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(`Failed to parse SQL: ${err.message}`);
    }

    const rowLimit = Math.max(1, Math.min(dto.rowLimit ?? 500, 5000));
    const timeoutMs = Math.max(100, Math.min(dto.timeoutMs ?? 10000, 60000));

    try {
      return await executeReadOnly(
        dto.dialect,
        dto.connectionUrl,
        dto.sql,
        rowLimit,
        timeoutMs,
      );
    } catch (err) {
      const hash = createHash('sha1').update(dto.sql).digest('hex').slice(0, 10);
      this.logger.error(
        `runQuery failed: dialect=${dto.dialect} sqlHash=${hash} err=${(err as Error).message}`,
      );
      throw new BadRequestException(
        `Query failed: ${(err as Error).message}`,
      );
    }
  }

  // ─── SQL → Code ─────────────────────────────────────────────────

  async sqlToCode(dto: SqlToCodeDto): Promise<SqlToCodeResult> {
    if (!dto.sql?.trim()) throw new BadRequestException('sql is required');
    const labels: Record<SqlToCodeDto['target'], string> = {
      prisma: 'Prisma schema (TypeScript)',
      drizzle: 'Drizzle ORM schema (TypeScript)',
      sqlalchemy: 'SQLAlchemy model classes (Python)',
      sqlx: 'Go structs + sqlx query helpers',
    };
    try {
      const system =
        `You are a code generator. Convert the provided SQL DDL into a ${labels[dto.target]}. ` +
        `Return ONLY source code — no markdown fences, no commentary.`;
      const raw = await this.llm.chat(
        [{ role: 'user', content: dto.sql }],
        system,
        { temperature: 0.1, maxTokens: 2000 },
      );
      return { code: stripFences(raw).trim() };
    } catch {
      return {
        code: `// LLM unavailable — install/start Ollama to generate ${labels[dto.target]}.`,
      };
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────

function extractJson(text: string): any {
  if (!text) return null;
  const cleaned = stripFences(text);
  const m = cleaned.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

function stripFences(text: string): string {
  if (!text) return '';
  return text
    .replace(/^\s*```[a-zA-Z]*\n?/, '')
    .replace(/\n?```\s*$/, '')
    .replace(/```/g, '');
}

function sanitizeType(type: string): string {
  return (type || 'text').replace(/[^A-Za-z0-9_]/g, '_') || 'text';
}

function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let buf = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(buf);
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf);
  return parts;
}

function parseSqlDdl(sql: string): TableMeta[] {
  const out: TableMeta[] = [];
  if (!sql) return out;
  const tableRe =
    /create\s+table\s+(?:if\s+not\s+exists\s+)?["`]?(\w+)["`]?\s*\(([\s\S]*?)\)\s*;/gi;
  let m: RegExpExecArray | null;
  while ((m = tableRe.exec(sql)) !== null) {
    const name = m[1];
    const body = m[2];
    const columns: ColumnMeta[] = [];
    const parts = splitTopLevel(body);
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (/^primary\s+key/i.test(trimmed)) {
        const pkm = trimmed.match(/\(([^)]+)\)/);
        if (pkm) {
          const keys = pkm[1]
            .split(',')
            .map((s) => s.trim().replace(/["`]/g, ''));
          for (const c of columns) if (keys.includes(c.name)) c.pk = true;
        }
        continue;
      }
      if (/^foreign\s+key/i.test(trimmed)) {
        const fkm = trimmed.match(
          /foreign\s+key\s*\(([^)]+)\)\s*references\s*["`]?(\w+)["`]?\s*\(([^)]+)\)/i,
        );
        if (fkm) {
          const col = fkm[1].trim().replace(/["`]/g, '');
          const refTable = fkm[2];
          const refCol = fkm[3].trim().replace(/["`]/g, '');
          const c = columns.find((x) => x.name === col);
          if (c) c.fk = { table: refTable, column: refCol };
        }
        continue;
      }
      const colm = trimmed.match(/^["`]?(\w+)["`]?\s+([A-Za-z][A-Za-z0-9_]*(?:\s*\([^)]*\))?)/);
      if (colm) {
        const col: ColumnMeta = { name: colm[1], type: colm[2] };
        if (/primary\s+key/i.test(trimmed)) col.pk = true;
        const ref = trimmed.match(
          /references\s+["`]?(\w+)["`]?\s*\(([^)]+)\)/i,
        );
        if (ref) {
          col.fk = {
            table: ref[1],
            column: ref[2].trim().replace(/["`]/g, ''),
          };
        }
        columns.push(col);
      }
    }
    out.push({ name, columns });
  }
  return out;
}

function parsePrismaSchema(schema: string): TableMeta[] {
  const out: TableMeta[] = [];
  if (!schema) return out;
  const PRISMA_SCALARS = new Set([
    'String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean',
    'DateTime', 'Json', 'Bytes', 'Unsupported',
  ]);
  const modelRe = /model\s+(\w+)\s*\{([\s\S]*?)\}/g;
  let m: RegExpExecArray | null;
  while ((m = modelRe.exec(schema)) !== null) {
    const name = m[1];
    const body = m[2];
    const columns: ColumnMeta[] = [];
    // fkFieldName -> { table, column }
    const fkMap = new Map<string, { table: string; column: string }>();

    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('//') || line.startsWith('@@')) continue;
      const head = line.match(/^(\w+)\s+(\w+)(\[\])?(\?)?/);
      if (!head) continue;
      const fname = head[1];
      const ftypeBase = head[2];
      const isList = !!head[3];

      // Any non-scalar field is a relation (virtual or back-relation), not a real column.
      if (!PRISMA_SCALARS.has(ftypeBase)) {
        if (/@relation\b/.test(line)) {
          const fieldsM = line.match(/fields:\s*\[([^\]]+)\]/);
          const refsM = line.match(/references:\s*\[([^\]]+)\]/);
          if (fieldsM && refsM) {
            const localFields = fieldsM[1].split(',').map((s) => s.trim());
            const refFields = refsM[1].split(',').map((s) => s.trim());
            localFields.forEach((lf, i) => {
              fkMap.set(lf, { table: ftypeBase, column: refFields[i] ?? refFields[0] });
            });
          }
        }
        continue;
      }
      if (isList) continue;

      const col: ColumnMeta = { name: fname, type: ftypeBase };
      if (/@id\b/.test(line)) col.pk = true;
      columns.push(col);
    }

    // Attach FKs to scalar columns referenced by relation fields
    for (const col of columns) {
      const fk = fkMap.get(col.name);
      if (fk) col.fk = fk;
    }

    out.push({ name, columns });
  }
  return out;
}

function regenerateCreate(t: TableMeta): string {
  const cols = t.columns
    .map((c) => `  ${c.name} ${c.type}${c.pk ? ' PRIMARY KEY' : ''}`)
    .join(',\n');
  return `CREATE TABLE ${t.name} (\n${cols}\n);`;
}
