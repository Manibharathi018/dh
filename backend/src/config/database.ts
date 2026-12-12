import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { config } from "./env";

export interface DbClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

export interface DatabaseProvider extends DbClient {
  withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

let sharedPool: Pool | null = null;

export function getPgPool(): Pool {
  if (!sharedPool) {
    if (!config.databaseUrl) {
      throw new Error("DATABASE_URL is not configured");
    }
    const useSsl =
      config.databaseUrl.includes("supabase") ||
      config.databaseUrl.includes("sslmode=require") ||
      config.isProduction;

    sharedPool = new Pool({
      connectionString: config.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 20000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return sharedPool;
}

export class PgDatabaseProvider implements DatabaseProvider {
  private pool: Pool | null;

  constructor(pool?: Pool) {
    this.pool = pool ?? null;
  }

  private getPool(): Pool {
    if (!this.pool) {
      this.pool = getPgPool();
    }
    return this.pool;
  }

  public async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>> {
    return this.getPool().query<T>(text, params);
  }

  public async withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.getPool().connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Ignore rollback failure so the original transaction error is preserved
      }
      throw error;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }
}
