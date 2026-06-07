export const DIALECTS = ['postgres', 'mysql', 'sqlite', 'mssql'] as const;
export type Dialect = (typeof DIALECTS)[number];

export type KeywordCase = 'upper' | 'lower' | 'preserve';
export type SqlToCodeTarget = 'prisma' | 'drizzle' | 'sqlalchemy' | 'sqlx';
export type SchemaKind = 'sql' | 'prisma';

export interface NlToSqlDto {
  prompt: string;
  dialect: Dialect;
  schema?: string;
}

export interface NlToSqlResult {
  sql: string;
  explanation: string;
  warnings: string[];
}

export interface FormatDto {
  sql: string;
  dialect: Dialect;
  keywordCase?: KeywordCase;
  indent?: number;
}

export interface FormatResult {
  sql: string;
}

export interface ExplainAnalyzeDto {
  plan: string;
  dialect: Dialect;
  schema?: string;
}

export interface ExplainIssue {
  severity: 'low' | 'medium' | 'high';
  title: string;
  detail: string;
}

export interface ExplainSuggestion {
  text: string;
  sql?: string;
}

export interface ExplainAnalyzeResult {
  issues: ExplainIssue[];
  suggestions: ExplainSuggestion[];
}

export interface ColumnMeta {
  name: string;
  type: string;
  pk?: boolean;
  fk?: { table: string; column: string };
}

export interface TableMeta {
  name: string;
  columns: ColumnMeta[];
}

export interface SchemaToMermaidDto {
  schema: string;
  kind: SchemaKind;
}

export interface SchemaToMermaidResult {
  mermaid: string;
  tables: TableMeta[];
}

export interface MigrationDiffDto {
  oldSchema: string;
  newSchema: string;
  dialect: Dialect;
}

export interface MigrationDiffResult {
  migration: string;
  summary: string[];
}

export interface RunQueryDto {
  connectionUrl: string;
  dialect: Dialect;
  sql: string;
  rowLimit?: number;
  timeoutMs?: number;
}

export interface RunQueryResult {
  columns: string[];
  rows: unknown[][];
  rowCount: number;
  durationMs: number;
  truncated: boolean;
}

export interface SqlToCodeDto {
  sql: string;
  target: SqlToCodeTarget;
}

export interface SqlToCodeResult {
  code: string;
}
