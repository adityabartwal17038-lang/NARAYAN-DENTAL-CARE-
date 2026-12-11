import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresUsingDatabaseUrl: boolean | undefined;
}

export function parseValidDatabaseUrl(raw?: string): string | null {
  if (!raw) return null;
  let trimmed = raw.trim();
  const psqlMatch = trimmed.match(/^psql\s+['"]?(postgres(?:ql)?:\/\/[^'"\s]+)['"]?$/i);
  if (psqlMatch) {
    trimmed = psqlMatch[1];
  }
  if (!/^postgres(?:ql)?:\/\//i.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) return null;
    return trimmed;
  } catch {
    return null;
  }
}

export function hasCloudSqlConfig(): boolean {
  return Boolean(process.env.SQL_HOST?.trim() && process.env.SQL_DB_NAME?.trim());
}

function buildCloudSqlPoolConfig(isNetlify: boolean): PoolConfig {
  return {
    host: process.env.SQL_HOST,
    port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : undefined,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    max: isNetlify ? 3 : 10,
    connectionTimeoutMillis: 15000,
  };
}

function attachPoolErrorHandler(pool: Pool) {
  pool.on('error', (err) => {
    console.error('Unexpected error on idle SQL pool client:', err);
  });
}

export const createPool = () => {
  if (!global._postgresPool) {
    const isNetlify = process.env.NETLIFY === 'true';
    const rawDatabaseUrl = process.env.DATABASE_URL?.trim();
    const validDatabaseUrl = parseValidDatabaseUrl(rawDatabaseUrl);
    const cloudSqlAvailable = hasCloudSqlConfig();

    if (rawDatabaseUrl && !validDatabaseUrl) {
      console.warn(
        cloudSqlAvailable
          ? 'Ignoring malformed DATABASE_URL and using Cloud SQL configuration instead.'
          : 'Ignoring malformed DATABASE_URL (expected postgres:// or postgresql:// URI).'
      );
    }

    let config: PoolConfig;
    if (validDatabaseUrl) {
      const disableSsl = validDatabaseUrl.includes('sslmode=disable') || process.env.SQL_SSL === 'false';
      global._postgresUsingDatabaseUrl = true;
      config = {
        connectionString: validDatabaseUrl,
        ssl: disableSsl ? false : { rejectUnauthorized: false },
        max: isNetlify ? 3 : 10,
        connectionTimeoutMillis: 15000,
        idleTimeoutMillis: isNetlify ? 10000 : 30000,
      };
    } else {
      global._postgresUsingDatabaseUrl = false;
      config = buildCloudSqlPoolConfig(isNetlify);
    }

    global._postgresPool = new Pool(config);
    attachPoolErrorHandler(global._postgresPool);
  }
  return global._postgresPool;
};

export async function fallbackToCloudSqlPoolIfAvailable(): Promise<boolean> {
  if (!global._postgresUsingDatabaseUrl || !hasCloudSqlConfig()) {
    return false;
  }
  console.warn('DATABASE_URL connection failed; falling back to Cloud SQL configuration.');
  const previousPool = global._postgresPool;
  const isNetlify = process.env.NETLIFY === 'true';
  global._postgresUsingDatabaseUrl = false;
  global._postgresPool = new Pool(buildCloudSqlPoolConfig(isNetlify));
  attachPoolErrorHandler(global._postgresPool);
  if (previousPool) {
    await previousPool.end().catch(() => undefined);
  }
  return true;
}

createPool();

const delegatingPool = {
  query: (...args: Parameters<Pool['query']>) => createPool().query(...args),
  connect: (...args: Parameters<Pool['connect']>) => createPool().connect(...args),
  end: () => createPool().end(),
  on: (...args: Parameters<Pool['on']>) => createPool().on(...args),
};

export const db = drizzle(delegatingPool as unknown as Pool, { schema });
