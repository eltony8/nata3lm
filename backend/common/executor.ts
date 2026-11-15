import type { Db } from "@/server/db/client";

/** A transaction handle (what `db.transaction(async (tx) => …)` passes in). */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * What every repository method takes first: the pool or the current transaction.
 * Services own the transaction boundary (`db.transaction`) and pass `tx` down.
 */
export type Executor = Db | Tx;
