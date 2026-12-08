import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

interface BoundStatement {
  _sql: string;
  _params: unknown[];
  bind(...params: unknown[]): BoundStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: true; meta: Record<string, unknown> }>;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<{ success: true; meta: { changes: number } }>;
  raw<T = unknown[]>(): Promise<T[]>;
}

/**
 * Lightweight in-memory Cloudflare D1 shim backed by Node's built-in `node:sqlite`.
 * Runs the real `migrations/0001_init.sql` schema so Drizzle queries, CHECK constraints,
 * UNIQUE keys, and composite primary keys are verified faithfully in tests.
 */
export function createInMemoryD1(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  const migrationPath = path.resolve(__dirname, '../../../../migrations/0001_init.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  sqlite.exec(migrationSql);

  const makeStatement = (sqlText: string, params: unknown[] = []): BoundStatement => ({
    _sql: sqlText,
    _params: params,
    bind(...nextParams: unknown[]) {
      return makeStatement(sqlText, nextParams);
    },
    async all<T = Record<string, unknown>>() {
      const stmt = sqlite.prepare(sqlText);
      const rows = stmt.all(...(params as never[])) as T[];
      return { results: rows, success: true, meta: { changes: 0 } };
    },
    async first<T = Record<string, unknown>>(colName?: string) {
      const stmt = sqlite.prepare(sqlText);
      const row = stmt.get(...(params as never[])) as Record<string, unknown> | undefined;
      if (!row) return null;
      if (colName) return (row[colName] as T) ?? null;
      return row as T;
    },
    async run() {
      const stmt = sqlite.prepare(sqlText);
      const info = stmt.run(...(params as never[]));
      return {
        success: true,
        meta: { changes: Number(info.changes ?? 0) },
      };
    },
    async raw<T = unknown[]>() {
      const stmt = sqlite.prepare(sqlText);
      const rows = stmt.all(...(params as never[])) as Record<string, unknown>[];
      return rows.map((row) => Object.values(row)) as T[];
    },
  });

  return {
    prepare(sqlText: string) {
      return makeStatement(sqlText) as unknown as D1PreparedStatement;
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]) {
      const results: D1Result<T>[] = [];
      sqlite.exec('BEGIN');
      try {
        for (const s of statements) {
          const bound = s as unknown as BoundStatement;
          const res = await bound.all<T>();
          results.push(res as unknown as D1Result<T>);
        }
        sqlite.exec('COMMIT');
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
      return results;
    },
    async exec(sqlText: string) {
      sqlite.exec(sqlText);
      return { count: 1, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
  } as unknown as D1Database;
}
