import { BadRequestException } from '@nestjs/common';
import type { Dialect, RunQueryResult } from './sql-studio.types';

/**
 * Execute a user-supplied SELECT in a read-only transaction with a row cap
 * and a per-query timeout. Drivers are lazy-loaded so ai-service can boot
 * even if one of them is missing.
 */
export async function executeReadOnly(
  dialect: Dialect,
  url: string,
  sql: string,
  rowLimit: number,
  timeoutMs: number,
): Promise<RunQueryResult> {
  const start = Date.now();
  const wrapped = `SELECT * FROM (${sql}) AS _sqlstudio_wrap LIMIT ${rowLimit}`;
  switch (dialect) {
    case 'postgres':
      return runPg(url, wrapped, rowLimit, timeoutMs, start);
    case 'mysql':
      return runMysql(url, wrapped, rowLimit, timeoutMs, start);
    case 'sqlite':
      return runSqlite(url, wrapped, rowLimit, timeoutMs, start);
    case 'mssql':
      return runMssql(url, sql, rowLimit, timeoutMs, start);
    default:
      throw new BadRequestException(`Unsupported dialect: ${dialect}`);
  }
}

/* eslint-disable @typescript-eslint/no-var-requires */

async function runPg(
  url: string,
  sql: string,
  limit: number,
  timeoutMs: number,
  start: number,
): Promise<RunQueryResult> {
  const { Client } = require('pg');
  const client = new Client({ connectionString: url, statement_timeout: timeoutMs });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET TRANSACTION READ ONLY');
    const res = await client.query(sql);
    await client.query('ROLLBACK');
    const columns: string[] = (res.fields || []).map((f: any) => f.name);
    const rows: unknown[][] = (res.rows || []).map((r: any) =>
      columns.map((col) => r[col]),
    );
    return {
      columns,
      rows,
      rowCount: rows.length,
      durationMs: Date.now() - start,
      truncated: rows.length >= limit,
    };
  } finally {
    try {
      await client.end();
    } catch {
      /* ignore */
    }
  }
}

async function runMysql(
  url: string,
  sql: string,
  limit: number,
  timeoutMs: number,
  start: number,
): Promise<RunQueryResult> {
  const mysql = require('mysql2/promise');
  const conn = await mysql.createConnection({ uri: url, connectTimeout: timeoutMs });
  try {
    await conn.query('START TRANSACTION READ ONLY');
    const raced: any = await Promise.race([
      conn.query(sql),
      new Promise((_, rej) =>
        setTimeout(() => rej(new Error('query timeout')), timeoutMs),
      ),
    ]);
    await conn.query('ROLLBACK');
    const rowsRaw: any[] = Array.isArray(raced) ? raced[0] : [];
    const fields: any[] = Array.isArray(raced) ? raced[1] : [];
    const columns: string[] = (fields || []).map((f: any) => f.name);
    const rows: unknown[][] = rowsRaw.map((r: any) => columns.map((col) => r[col]));
    return {
      columns,
      rows,
      rowCount: rows.length,
      durationMs: Date.now() - start,
      truncated: rows.length >= limit,
    };
  } finally {
    try {
      await conn.end();
    } catch {
      /* ignore */
    }
  }
}

async function runSqlite(
  url: string,
  sql: string,
  limit: number,
  _timeoutMs: number,
  start: number,
): Promise<RunQueryResult> {
  // Use Node 22+'s built-in node:sqlite — no native build required.
  const { DatabaseSync } = require('node:sqlite');
  const path = url.startsWith('sqlite://') ? url.slice('sqlite://'.length) : url;
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const stmt = db.prepare(sql);
    const rowsRaw: any[] = stmt.all();
    const columns: string[] = rowsRaw.length ? Object.keys(rowsRaw[0]) : [];
    const rows: unknown[][] = rowsRaw.map((r: any) =>
      columns.map((col) => r[col]),
    );
    return {
      columns,
      rows,
      rowCount: rows.length,
      durationMs: Date.now() - start,
      truncated: rows.length >= limit,
    };
  } finally {
    try {
      db.close();
    } catch {
      /* ignore */
    }
  }
}

async function runMssql(
  url: string,
  sql: string,
  limit: number,
  timeoutMs: number,
  start: number,
): Promise<RunQueryResult> {
  const { Connection, Request } = require('tedious');
  const parsed = new URL(url);
  const config = {
    server: parsed.hostname,
    authentication: {
      type: 'default',
      options: {
        userName: decodeURIComponent(parsed.username),
        password: decodeURIComponent(parsed.password),
      },
    },
    options: {
      port: parsed.port ? Number(parsed.port) : 1433,
      database: parsed.pathname.replace(/^\//, ''),
      encrypt: true,
      trustServerCertificate: true,
      requestTimeout: timeoutMs,
      connectTimeout: timeoutMs,
    },
  };
  return new Promise<RunQueryResult>((resolve, reject) => {
    const conn = new Connection(config);
    const columns: string[] = [];
    const rows: unknown[][] = [];
    conn.on('connect', (err: any) => {
      if (err) {
        try {
          conn.close();
        } catch {
          /* ignore */
        }
        return reject(err);
      }
      const full =
        `SET TRANSACTION ISOLATION LEVEL SNAPSHOT; ` +
        `BEGIN TRAN; ` +
        `SELECT TOP ${limit} * FROM (${sql}) AS _sqlstudio_wrap; ` +
        `ROLLBACK;`;
      const req = new Request(full, (rerr: any) => {
        try {
          conn.close();
        } catch {
          /* ignore */
        }
        if (rerr) return reject(rerr);
        resolve({
          columns,
          rows,
          rowCount: rows.length,
          durationMs: Date.now() - start,
          truncated: rows.length >= limit,
        });
      });
      req.on('columnMetadata', (cols: any[]) => {
        for (const c of cols) columns.push(c.colName);
      });
      req.on('row', (cols: any[]) => {
        rows.push(cols.map((c: any) => c.value));
      });
      conn.execSql(req);
    });
    conn.connect();
  });
}
