import { DbClient } from "../config/database";

interface PgErrorLike {
  code?: string;
  constraint?: string;
}

export function isPgUniqueViolation(err: unknown): err is PgErrorLike {
  return Boolean(err && typeof err === "object" && (err as PgErrorLike).code === "23505");
}

/**
 * Executes a DB operation inside an optional transaction savepoint so a
 * caught PostgreSQL error does not abort the outer transaction.
 */
export async function runWithOptionalSavepoint<T>(
  client: DbClient,
  inTx: boolean,
  savepointName: string,
  fn: () => Promise<T>,
  onError: (err: unknown) => Promise<T>
): Promise<T> {
  if (inTx) {
    await client.query(`SAVEPOINT ${savepointName}`);
  }
  try {
    const result = await fn();
    if (inTx) {
      await client.query(`RELEASE SAVEPOINT ${savepointName}`);
    }
    return result;
  } catch (err) {
    if (inTx) {
      await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
    }
    return onError(err);
  }
}

const SEQUENCE_RESYNC_TABLES = new Set(["cart", "cart_items", "payment"]);

/**
 * Resets a BIGSERIAL sequence to MAX(id) + 1 when migrated data left it behind.
 */
export async function resyncIdSequence(client: DbClient, tableName: string): Promise<void> {
  if (!SEQUENCE_RESYNC_TABLES.has(tableName)) {
    throw new Error(`Unsupported table for sequence resync: ${tableName}`);
  }
  await client.query(
    `SELECT setval(
       pg_get_serial_sequence($1, 'id'),
       COALESCE((SELECT MAX(id) FROM ${tableName}), 0) + 1,
       false
     )`,
    [tableName]
  );
}
