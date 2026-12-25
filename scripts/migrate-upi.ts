import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, '../db/migrations');
const KNOWN_PROD_BRANCH_MARKER = 'br-billowing-waterfall-bsk3jul4';

function getDatabaseUrl(): string {
  const url = (process.env.NEON_DATABASE_URL || process.env.DATABASE_URL || '').trim();
  if (!url) {
    throw new Error(
      'Missing NEON_DATABASE_URL (or DATABASE_URL). Set your Neon dropx-upi-dev connection string in .env before running migrations.'
    );
  }
  return url;
}

function assertSafeTarget(connectionUrl: string, args: string[]): void {
  const allowProd = args.includes('--allow-production');
  const branchHint = (process.env.NEON_BRANCH_NAME || '').trim();
  const isProdMarker =
    connectionUrl.includes(KNOWN_PROD_BRANCH_MARKER) ||
    branchHint === KNOWN_PROD_BRANCH_MARKER ||
    branchHint.toLowerCase() === 'production' ||
    branchHint.toLowerCase() === 'main';

  if (isProdMarker && !allowProd) {
    throw new Error(
      'Safety guard blocked migration: target appears to be the production branch. ' +
        'Use the isolated dropx-upi-dev branch or explicitly pass --allow-production after backup and approval.'
    );
  }
}

function redactHost(connectionUrl: string): string {
  try {
    const parsed = new URL(connectionUrl);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return '[invalid-url]';
  }
}

async function ensureMigrationsTable(client: pg.PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(120) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args.find((a) => !a.startsWith('--')) || 'status';
  const dbUrl = getDatabaseUrl();
  assertSafeTarget(dbUrl, args);

  const pool = new pg.Pool({
    connectionString: dbUrl,
    ssl: {rejectUnauthorized: true},
    max: 1,
    connectionTimeoutMillis: 15_000,
  });

  console.log(`[DropX UPI Migrate] Target: ${redactHost(dbUrl)} | Command: ${command}`);

  const client = await pool.connect();
  try {
    await ensureMigrationsTable(client);

    const files = await fs.readdir(MIGRATIONS_DIR);
    const upFiles = files.filter((f) => f.endsWith('.up.sql')).sort();
    const appliedRes = await client.query<{version: string; applied_at: string}>(
      'SELECT version, applied_at FROM schema_migrations ORDER BY version ASC'
    );
    const applied = new Set(appliedRes.rows.map((r) => r.version));

    if (command === 'status') {
      for (const file of upFiles) {
        const version = file.replace(/\.up\.sql$/, '');
        console.log(`  - ${version}: ${applied.has(version) ? 'APPLIED' : 'PENDING'}`);
      }
      return;
    }

    if (command === 'up') {
      let ran = 0;
      for (const file of upFiles) {
        const version = file.replace(/\.up\.sql$/, '');
        if (applied.has(version)) continue;
        const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf-8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
          await client.query('COMMIT');
          console.log(`  [OK] Applied ${version}`);
          ran += 1;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        }
      }
      console.log(`[DropX UPI Migrate] Done. Applied ${ran} migration(s).`);
      return;
    }

    if (command === 'down') {
      if (!args.includes('--confirm-rollback')) {
        throw new Error(
          'Rollback is destructive. Re-run with --confirm-rollback to revert the latest migration.'
        );
      }
      const latest = appliedRes.rows[appliedRes.rows.length - 1];
      if (!latest) {
        console.log('  No applied migrations to roll back.');
        return;
      }
      const downPath = path.join(MIGRATIONS_DIR, `${latest.version}.down.sql`);
      const sql = await fs.readFile(downPath, 'utf-8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('DELETE FROM schema_migrations WHERE version = $1', [latest.version]);
        await client.query('COMMIT');
        console.log(`  [OK] Rolled back ${latest.version}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
      return;
    }

    throw new Error(`Unknown command "${command}". Use: up | down | status`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[DropX UPI Migrate] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
