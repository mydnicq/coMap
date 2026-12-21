import { fileURLToPath } from "node:url";

import { BunFileSystem, BunPath } from "@effect/platform-bun";
import { SqliteClient, SqliteMigrator } from "@effect/sql-sqlite-bun";
import { Effect, Layer } from "effect";
import { SqlClient } from "effect/sql";

const migrationsDirectory = fileURLToPath(
  new URL("../../migrations", import.meta.url)
);

/** Builds a scoped SQLite layer that migrates the database and enables foreign keys. */
export const makeSqliteDatabaseLayer = (databasePath: string) => {
  const sqliteClientLayer = SqliteClient.layer({ filename: databasePath });
  const migratorLayer = SqliteMigrator.layer({
    loader: SqliteMigrator.fromFileSystem(migrationsDirectory),
  }).pipe(Layer.provide(BunFileSystem.layer), Layer.provide(BunPath.layer));
  const migratedClientLayer = migratorLayer.pipe(
    Layer.provideMerge(sqliteClientLayer)
  );
  const foreignKeysLayer = Layer.effectDiscard(
    Effect.gen(function* enableForeignKeys() {
      const sql = yield* SqlClient.SqlClient;
      yield* sql`PRAGMA foreign_keys = ON`;
    })
  );
  return foreignKeysLayer.pipe(Layer.provideMerge(migratedClientLayer));
};
