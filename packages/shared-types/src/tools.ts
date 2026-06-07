export interface ApiToInterfaceDto {
  jsonInput: string;
  language: 'typescript' | 'python' | 'java' | 'go';
  rootName?: string;
}

export interface ApiToInterfaceResult {
  code: string;
  language: string;
}

export interface CodeConvertDto {
  code: string;
  fromLanguage: string;
  toLanguage: string;
}

export interface CodeConvertResult {
  code: string;
  fromLanguage: string;
  toLanguage: string;
  notes?: string[];
}

export interface ErrorDebugDto {
  error: string;
  stackTrace?: string;
  code?: string;
  language?: string;
}

export interface ErrorDebugResult {
  rootCause: string;
  explanation: string;
  fix: string;
  fixedCode?: string;
}

export interface SnippetGenerateDto {
  description: string;
  language: string;
  framework?: string;
}

export interface SnippetGenerateResult {
  code: string;
  language: string;
  explanation: string;
}

export interface ProjectGenerateDto {
  name: string;
  description: string;
  stack: string[];
  features: string[];
}

export interface ProjectGenerateResult {
  jobId: string;
  status: 'queued' | 'generating' | 'completed' | 'failed';
  files?: { path: string; content: string }[];
}

// ─── API Testing Types ─────────────────────────────────────────

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface ApiTestRequestDto {
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  params?: Record<string, string>;
  timeout?: number;
}

export interface ApiTestResponseDto {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  size: number;
  time: number;
}

export interface RateLimitTestDto {
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  totalRequests: number;
  concurrency: number;
  delayMs?: number;
}

export interface RateLimitTestResultDto {
  totalRequests: number;
  successCount: number;
  failCount: number;
  rateLimitedCount: number;
  statusCodes: Record<number, number>;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  totalDuration: number;
  requestsPerSecond: number;
  responses: Array<{
    index: number;
    status: number;
    time: number;
    rateLimited: boolean;
  }>;
  rateLimitHeaders?: Record<string, string>;
  analysis: string;
}

export interface LoadTestDto {
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  duration: number;
  concurrency: number;
  rampUp?: number;
}

export interface LoadTestResultDto {
  totalRequests: number;
  successCount: number;
  failCount: number;
  statusCodes: Record<number, number>;
  avgResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  requestsPerSecond: number;
  totalDuration: number;
  timeline: Array<{
    second: number;
    requests: number;
    avgTime: number;
    errors: number;
  }>;
  analysis: string;
}

export interface SecurityTestDto {
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface SecurityTestResultDto {
  score: number;
  grade: string;
  checks: Array<{
    name: string;
    category: 'headers' | 'cors' | 'auth' | 'injection' | 'ssl' | 'info-leak';
    status: 'pass' | 'fail' | 'warn' | 'info';
    description: string;
    recommendation?: string;
  }>;
  summary: string;
}

// ─── SQL Studio ─────────────────────────────────────────────────

export type SqlStudioDialect = 'postgres' | 'mysql' | 'sqlite' | 'mssql';
export type SqlStudioKeywordCase = 'upper' | 'lower' | 'preserve';
export type SqlStudioCodeTarget = 'prisma' | 'drizzle' | 'sqlalchemy' | 'sqlx';
export type SqlStudioSchemaKind = 'sql' | 'prisma';

export interface SqlStudioNlToSqlDto {
  prompt: string;
  dialect: SqlStudioDialect;
  schema?: string;
}

export interface SqlStudioNlToSqlResult {
  sql: string;
  explanation: string;
  warnings: string[];
}

export interface SqlStudioFormatDto {
  sql: string;
  dialect: SqlStudioDialect;
  keywordCase?: SqlStudioKeywordCase;
  indent?: number;
}

export interface SqlStudioFormatResult {
  sql: string;
}

export interface SqlStudioExplainDto {
  plan: string;
  dialect: SqlStudioDialect;
  schema?: string;
}

export interface SqlStudioExplainIssue {
  severity: 'low' | 'medium' | 'high';
  title: string;
  detail: string;
}

export interface SqlStudioExplainSuggestion {
  text: string;
  sql?: string;
}

export interface SqlStudioExplainResult {
  issues: SqlStudioExplainIssue[];
  suggestions: SqlStudioExplainSuggestion[];
}

export interface SqlStudioColumnMeta {
  name: string;
  type: string;
  pk?: boolean;
  fk?: { table: string; column: string };
}

export interface SqlStudioTableMeta {
  name: string;
  columns: SqlStudioColumnMeta[];
}

export interface SqlStudioSchemaToDiagramDto {
  schema: string;
  kind: SqlStudioSchemaKind;
}

export interface SqlStudioSchemaToDiagramResult {
  mermaid: string;
  tables: SqlStudioTableMeta[];
}

export interface SqlStudioMigrationDiffDto {
  oldSchema: string;
  newSchema: string;
  dialect: SqlStudioDialect;
}

export interface SqlStudioMigrationDiffResult {
  migration: string;
  summary: string[];
}

export interface SqlStudioRunQueryDto {
  connectionUrl: string;
  dialect: SqlStudioDialect;
  sql: string;
  rowLimit?: number;
  timeoutMs?: number;
}

export interface SqlStudioRunQueryResult {
  columns: string[];
  rows: unknown[][];
  rowCount: number;
  durationMs: number;
  truncated: boolean;
}

export interface SqlStudioToCodeDto {
  sql: string;
  target: SqlStudioCodeTarget;
}

export interface SqlStudioToCodeResult {
  code: string;
}
