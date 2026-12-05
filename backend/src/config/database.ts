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
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 20000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return sharedPool;
}

export class PgDatabaseProvider implements DatabaseProvider {
  private readonly pool: Pool;

  constructor(pool?: Pool) {
    this.pool = pool ?? getPgPool();
  }

  public async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  public async withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}
