/* eslint-disable jsdoc/require-yields */
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

/** Forward-only migration that creates the maps, map_nodes, and map_edges tables. */
export default Effect.gen(function* runInitialMigration() {
  const sql = yield* SqlClient.SqlClient;

  yield* sql`
    CREATE TABLE maps (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      map_type TEXT NOT NULL,
      schema_version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;

  yield* sql`
    CREATE TABLE map_nodes (
      id TEXT PRIMARY KEY,
      map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      label TEXT NOT NULL,
      data TEXT NOT NULL,
      ordinal INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (map_id, id)
    )
  `;

  yield* sql`
    CREATE TABLE map_edges (
      id TEXT PRIMARY KEY,
      map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      label TEXT,
      source_node_id TEXT NOT NULL,
      target_node_id TEXT NOT NULL,
      data TEXT NOT NULL,
      ordinal INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (map_id, source_node_id) REFERENCES map_nodes(map_id, id) ON DELETE CASCADE,
      FOREIGN KEY (map_id, target_node_id) REFERENCES map_nodes(map_id, id) ON DELETE CASCADE
    )
  `;

  yield* sql`CREATE INDEX idx_maps_owner_id ON maps (owner_id)`;
  yield* sql`CREATE INDEX idx_map_nodes_map_id ON map_nodes (map_id)`;
  yield* sql`CREATE INDEX idx_map_edges_map_id ON map_edges (map_id)`;
  yield* sql`CREATE INDEX idx_map_edges_map_id_source_node_id ON map_edges (map_id, source_node_id)`;
  yield* sql`CREATE INDEX idx_map_edges_map_id_target_node_id ON map_edges (map_id, target_node_id)`;
});
