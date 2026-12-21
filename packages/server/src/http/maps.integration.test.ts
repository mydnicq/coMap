import { Database } from "bun:sqlite";

import { Api, MapEdgeId, MapId, MapNodeId } from "@comap/shared";
import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { HttpApiClient } from "effect/http-api";

import {
  makeTestComapDatabase,
  makeTestComapServerLayer,
} from "../comap-server-test-fixture.ts";

const testDatabase = makeTestComapDatabase();
const TestServerLayer = makeTestComapServerLayer(testDatabase.databasePath);

afterAll(() => {
  testDatabase.removeTestDatabase();
});

const runSqliteDatabase = (
  databasePath: string,
  operation: (database: Database) => void
) => {
  const database = new Database(databasePath);
  try {
    operation(database);
  } finally {
    database.close();
  }
};

const updateMapOwnerId = (
  databasePath: string,
  mapId: MapId,
  ownerId: string
) => {
  runSqliteDatabase(databasePath, (database) => {
    database.run("UPDATE maps SET owner_id = ? WHERE id = ?", [ownerId, mapId]);
  });
};

const updateMapSchemaVersion = (
  databasePath: string,
  mapId: MapId,
  schemaVersion: number
) => {
  runSqliteDatabase(databasePath, (database) => {
    database.run("UPDATE maps SET schema_version = ? WHERE id = ?", [
      schemaVersion,
      mapId,
    ]);
  });
};

const insertMapNode = (input: {
  readonly mapId: MapId;
  readonly kind: string;
  readonly label: string;
  readonly data: unknown;
  readonly ordinal?: number | null;
}): MapNodeId => {
  const nodeId = MapNodeId.make(crypto.randomUUID());
  const now = new Date().toISOString();
  runSqliteDatabase(testDatabase.databasePath, (database) => {
    database.run(
      "INSERT INTO map_nodes (id, map_id, kind, label, data, ordinal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        nodeId,
        input.mapId,
        input.kind,
        input.label,
        JSON.stringify(input.data),
        input.ordinal ?? null,
        now,
        now,
      ]
    );
  });
  return nodeId;
};

const insertMapEdge = (input: {
  readonly mapId: MapId;
  readonly kind: string;
  readonly label?: string | null;
  readonly sourceNodeId: MapNodeId;
  readonly targetNodeId: MapNodeId;
  readonly data: unknown;
  readonly ordinal?: number | null;
}): MapEdgeId => {
  const edgeId = MapEdgeId.make(crypto.randomUUID());
  const now = new Date().toISOString();
  runSqliteDatabase(testDatabase.databasePath, (database) => {
    database.run(
      "INSERT INTO map_edges (id, map_id, kind, label, source_node_id, target_node_id, data, ordinal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        edgeId,
        input.mapId,
        input.kind,
        input.label ?? null,
        input.sourceNodeId,
        input.targetNodeId,
        JSON.stringify(input.data),
        input.ordinal ?? null,
        now,
        now,
      ]
    );
  });
  return edgeId;
};

const executeRawMapPost = (payload: unknown) =>
  HttpClient.execute(
    HttpClientRequest.post("/api/maps").pipe(
      HttpClientRequest.bodyJsonUnsafe(payload)
    )
  );

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

describe("Maps HTTP integration", () => {
  it.live(
    "Create freeform map → returns MapDetail with schemaVersion 1, one node of kind node labeled with the title, and zero edges",
    () =>
      Effect.gen(function* createFreeformMap() {
        const client = yield* HttpApiClient.make(Api);
        const detail = yield* client.maps.createMap({
          payload: { title: "Checkout system", mapType: "freeform" },
        });

        assert.strictEqual(detail.map.title, "Checkout system");
        assert.strictEqual(detail.map.mapType, "freeform");
        assert.strictEqual(detail.map.schemaVersion, 1);
        assert.strictEqual(detail.nodes.length, 1);
        assert.deepStrictEqual(
          detail.nodes.map((node) => ({
            data: node.data,
            kind: node.kind,
            label: node.label,
            ordinal: node.ordinal,
          })),
          [
            {
              data: {},
              kind: "node",
              label: "Checkout system",
              ordinal: null,
            },
          ]
        );
        assert.strictEqual(detail.edges.length, 0);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Create flowchart map → returns MapDetail with one start node labeled with the title and zero edges",
    () =>
      Effect.gen(function* createFlowchartMap() {
        const client = yield* HttpApiClient.make(Api);
        const detail = yield* client.maps.createMap({
          payload: { title: "Order flow", mapType: "flow" },
        });

        assert.strictEqual(detail.map.title, "Order flow");
        assert.strictEqual(detail.map.mapType, "flow");
        assert.strictEqual(detail.map.schemaVersion, 1);
        assert.strictEqual(detail.nodes.length, 1);
        assert.deepStrictEqual(
          detail.nodes.map((node) => ({
            kind: node.kind,
            label: node.label,
          })),
          [{ kind: "start", label: "Order flow" }]
        );
        assert.strictEqual(detail.edges.length, 0);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Create sequence map → returns MapDetail with zero nodes and zero edges",
    () =>
      Effect.gen(function* createSequenceMap() {
        const client = yield* HttpApiClient.make(Api);
        const detail = yield* client.maps.createMap({
          payload: { title: "Payment flow", mapType: "sequence" },
        });

        assert.strictEqual(detail.map.title, "Payment flow");
        assert.strictEqual(detail.map.mapType, "sequence");
        assert.strictEqual(detail.map.schemaVersion, 1);
        assert.strictEqual(detail.nodes.length, 0);
        assert.strictEqual(detail.edges.length, 0);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Create ER map → returns MapDetail with zero nodes and zero edges",
    () =>
      Effect.gen(function* createErMap() {
        const client = yield* HttpApiClient.make(Api);
        const detail = yield* client.maps.createMap({
          payload: { title: "Shop data model", mapType: "er" },
        });

        assert.strictEqual(detail.map.title, "Shop data model");
        assert.strictEqual(detail.map.mapType, "er");
        assert.strictEqual(detail.map.schemaVersion, 1);
        assert.strictEqual(detail.nodes.length, 0);
        assert.strictEqual(detail.edges.length, 0);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Create map with empty title → returns HTTP 400 and creates no map",
    () =>
      Effect.gen(function* createMapWithEmptyTitle() {
        const client = yield* HttpApiClient.make(Api);
        const before = yield* client.maps.listMaps();

        const response = yield* executeRawMapPost({
          title: "",
          mapType: "freeform",
        });

        assert.strictEqual(response.status, 400);
        const after = yield* client.maps.listMaps();
        assert.strictEqual(after.length, before.length);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Create map with invalid mapType → returns HTTP 400 and creates no map",
    () =>
      Effect.gen(function* createMapWithInvalidType() {
        const client = yield* HttpApiClient.make(Api);
        const before = yield* client.maps.listMaps();

        const response = yield* executeRawMapPost({
          title: "Invalid type map",
          mapType: "gantt",
        });

        assert.strictEqual(response.status, 400);
        const after = yield* client.maps.listMaps();
        assert.strictEqual(after.length, before.length);
        assert.isFalse(after.some((map) => map.title === "Invalid type map"));
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "List maps after create → includes the created maps for the current user and returns public Map fields only",
    () =>
      Effect.gen(function* listMapsAfterCreate() {
        const client = yield* HttpApiClient.make(Api);
        const freeform = yield* client.maps.createMap({
          payload: { title: "Listed freeform", mapType: "freeform" },
        });
        const sequence = yield* client.maps.createMap({
          payload: { title: "Listed sequence", mapType: "sequence" },
        });

        const maps = yield* client.maps.listMaps();
        assert.isTrue(maps.some((map) => map.id === freeform.map.id));
        assert.isTrue(maps.some((map) => map.id === sequence.map.id));

        const rawResponse = yield* HttpClient.get("/api/maps");
        assert.strictEqual(rawResponse.status, 200);
        const rawMaps: unknown = yield* rawResponse.json;
        assert.isTrue(Array.isArray(rawMaps));
        if (!Array.isArray(rawMaps)) {
          return;
        }
        const rawMapList: readonly unknown[] = rawMaps;
        assert.strictEqual(rawMapList.length, maps.length);
        for (const rawMap of rawMapList) {
          assert.isTrue(isPlainRecord(rawMap));
          if (!isPlainRecord(rawMap)) {
            continue;
          }
          assert.deepStrictEqual(Object.keys(rawMap).toSorted(), [
            "createdAt",
            "id",
            "mapType",
            "schemaVersion",
            "title",
            "updatedAt",
          ]);
        }
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Get map after create → returns title, type, schema version, and nodes",
    () =>
      Effect.gen(function* getMapAfterCreate() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Readable flow", mapType: "flow" },
        });

        const detail = yield* client.maps.getMap({
          params: { id: created.map.id },
        });

        assert.strictEqual(detail.map.id, created.map.id);
        assert.strictEqual(detail.map.title, "Readable flow");
        assert.strictEqual(detail.map.mapType, "flow");
        assert.strictEqual(detail.map.schemaVersion, 1);
        assert.deepStrictEqual(
          detail.nodes.map((node) => ({
            kind: node.kind,
            label: node.label,
          })),
          [{ kind: "start", label: "Readable flow" }]
        );
        assert.strictEqual(detail.edges.length, 0);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live("Get unknown map id → returns MapNotFound with HTTP 404", () =>
    Effect.gen(function* getUnknownMap() {
      const client = yield* HttpApiClient.make(Api);
      const unknownMapId = MapId.make(crypto.randomUUID());

      const error = yield* client.maps
        .getMap({ params: { id: unknownMapId } })
        .pipe(Effect.flip);

      assert.strictEqual(error._tag, "MapNotFound");
    }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Get map owned by another user → returns MapNotFound with HTTP 404",
    () =>
      Effect.gen(function* getOtherUserMap() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Other owner map", mapType: "sequence" },
        });
        updateMapOwnerId(
          testDatabase.databasePath,
          created.map.id,
          "another-user"
        );

        const error = yield* client.maps
          .getMap({ params: { id: created.map.id } })
          .pipe(Effect.flip);

        assert.strictEqual(error._tag, "MapNotFound");
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "List maps with a map owned by another user → excludes the other user's map",
    () =>
      Effect.gen(function* listMapsWithOtherUserMap() {
        const client = yield* HttpApiClient.make(Api);
        const ownMap = yield* client.maps.createMap({
          payload: { title: "Owned list map", mapType: "er" },
        });
        const otherMap = yield* client.maps.createMap({
          payload: { title: "Excluded other map", mapType: "er" },
        });
        updateMapOwnerId(
          testDatabase.databasePath,
          otherMap.map.id,
          "another-user"
        );

        const maps = yield* client.maps.listMaps();

        assert.isTrue(maps.some((map) => map.id === ownMap.map.id));
        assert.isFalse(maps.some((map) => map.id === otherMap.map.id));
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Get map with an unsupported schema version → returns HTTP 500 and later list requests still work",
    () =>
      Effect.gen(function* getMapWithUnsupportedSchemaVersion() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Stored future schema", mapType: "freeform" },
        });
        updateMapSchemaVersion(testDatabase.databasePath, created.map.id, 999);

        const response = yield* HttpClient.execute(
          HttpClientRequest.get(`/api/maps/${created.map.id}`)
        );

        assert.strictEqual(response.status, 500);
        const maps = yield* client.maps.listMaps();
        assert.isTrue(maps.some((map) => map.id === created.map.id));
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Get map with stored node positions and known kinds → returns nodes and edges with decoded data",
    () =>
      Effect.gen(function* getFlowMapWithDiagramData() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Renderable flow", mapType: "flow" },
        });
        const [startNode] = created.nodes;
        assert.isDefined(startNode);

        const processNodeId = insertMapNode({
          mapId: created.map.id,
          kind: "process",
          label: "Approve order",
          data: { position: { x: 10, y: 20 } },
        });
        const transitionEdgeId = insertMapEdge({
          mapId: created.map.id,
          kind: "transition",
          label: "Approve",
          sourceNodeId: startNode.id,
          targetNodeId: processNodeId,
          data: {},
        });

        const detail = yield* client.maps.getMap({
          params: { id: created.map.id },
        });

        const processNode = detail.nodes.find(
          (node) => node.id === processNodeId
        );
        assert.isDefined(processNode);
        assert.deepStrictEqual(processNode.data, {
          position: { x: 10, y: 20 },
        });

        const transitionEdge = detail.edges.find(
          (edge) => edge.id === transitionEdgeId
        );
        assert.isDefined(transitionEdge);
        assert.strictEqual(transitionEdge.kind, "transition");
        assert.strictEqual(transitionEdge.label, "Approve");
        assert.strictEqual(transitionEdge.sourceNodeId, startNode.id);
        assert.strictEqual(transitionEdge.targetNodeId, processNodeId);
        assert.deepStrictEqual(transitionEdge.data, {});
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Get ER map with entity attributes and relationship cardinalities → returns the attributes and cardinalities",
    () =>
      Effect.gen(function* getErMapWithDiagramData() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Shop relations", mapType: "er" },
        });
        const customerData = {
          position: { x: 0, y: 0 },
          attributes: [{ name: "id", type: "integer" }, { name: "email" }],
        };
        const orderData = {
          position: { x: 420, y: 0 },
          attributes: [{ name: "total", type: "money" }],
        };
        const customerNodeId = insertMapNode({
          mapId: created.map.id,
          kind: "entity",
          label: "Customer",
          data: customerData,
        });
        const orderNodeId = insertMapNode({
          mapId: created.map.id,
          kind: "entity",
          label: "Order",
          data: orderData,
        });
        const relationshipEdgeId = insertMapEdge({
          mapId: created.map.id,
          kind: "relationship",
          label: "places",
          sourceNodeId: customerNodeId,
          targetNodeId: orderNodeId,
          data: { sourceCardinality: "one", targetCardinality: "many" },
        });

        const detail = yield* client.maps.getMap({
          params: { id: created.map.id },
        });

        const customerNode = detail.nodes.find(
          (node) => node.id === customerNodeId
        );
        assert.isDefined(customerNode);
        assert.deepStrictEqual(customerNode.data, customerData);

        const orderNode = detail.nodes.find((node) => node.id === orderNodeId);
        assert.isDefined(orderNode);
        assert.deepStrictEqual(orderNode.data, orderData);

        const relationshipEdge = detail.edges.find(
          (edge) => edge.id === relationshipEdgeId
        );
        assert.isDefined(relationshipEdge);
        assert.strictEqual(relationshipEdge.kind, "relationship");
        assert.strictEqual(relationshipEdge.label, "places");
        assert.deepStrictEqual(relationshipEdge.data, {
          sourceCardinality: "one",
          targetCardinality: "many",
        });
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live("Get map with invalid known node data → returns HTTP 500", () =>
    Effect.gen(function* getMapWithInvalidNodeData() {
      const client = yield* HttpApiClient.make(Api);
      const created = yield* client.maps.createMap({
        payload: { title: "Invalid entity data", mapType: "er" },
      });
      insertMapNode({
        mapId: created.map.id,
        kind: "entity",
        label: "Broken entity",
        data: { attributes: [{ name: "" }] },
      });

      const response = yield* HttpClient.execute(
        HttpClientRequest.get(`/api/maps/${created.map.id}`)
      );

      assert.strictEqual(response.status, 500);
      const listResponse = yield* HttpClient.get("/api/maps");
      assert.strictEqual(listResponse.status, 200);
    }).pipe(Effect.provide(TestServerLayer))
  );

  it.live("Get map with invalid known edge data → returns HTTP 500", () =>
    Effect.gen(function* getMapWithInvalidEdgeData() {
      const client = yield* HttpApiClient.make(Api);
      const created = yield* client.maps.createMap({
        payload: { title: "Invalid relationship data", mapType: "er" },
      });
      const sourceNodeId = insertMapNode({
        mapId: created.map.id,
        kind: "entity",
        label: "Source entity",
        data: {},
      });
      const targetNodeId = insertMapNode({
        mapId: created.map.id,
        kind: "entity",
        label: "Target entity",
        data: {},
      });
      insertMapEdge({
        mapId: created.map.id,
        kind: "relationship",
        label: "invalid",
        sourceNodeId,
        targetNodeId,
        data: { sourceCardinality: "zero", targetCardinality: "many" },
      });

      const response = yield* HttpClient.execute(
        HttpClientRequest.get(`/api/maps/${created.map.id}`)
      );

      assert.strictEqual(response.status, 500);
    }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Get map with unknown node and edge kinds → returns the nodes and edges unchanged",
    () =>
      Effect.gen(function* getMapWithUnknownKinds() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Unknown kinds map", mapType: "freeform" },
        });
        const [seedNode] = created.nodes;
        assert.isDefined(seedNode);

        const unknownNodeData = {
          position: { x: 20, y: 30 },
          customField: "kept",
        };
        const unknownNodeId = insertMapNode({
          mapId: created.map.id,
          kind: "customNode",
          label: "Custom node",
          data: unknownNodeData,
        });
        const unknownEdgeData = { customFlag: true };
        const unknownEdgeId = insertMapEdge({
          mapId: created.map.id,
          kind: "customEdge",
          label: "Custom link",
          sourceNodeId: unknownNodeId,
          targetNodeId: seedNode.id,
          data: unknownEdgeData,
        });

        const detail = yield* client.maps.getMap({
          params: { id: created.map.id },
        });

        const unknownNode = detail.nodes.find(
          (node) => node.id === unknownNodeId
        );
        assert.isDefined(unknownNode);
        assert.strictEqual(unknownNode.kind, "customNode");
        assert.deepStrictEqual(unknownNode.data, unknownNodeData);

        const unknownEdge = detail.edges.find(
          (edge) => edge.id === unknownEdgeId
        );
        assert.isDefined(unknownEdge);
        assert.strictEqual(unknownEdge.kind, "customEdge");
        assert.strictEqual(unknownEdge.label, "Custom link");
        assert.deepStrictEqual(unknownEdge.data, unknownEdgeData);
      }).pipe(Effect.provide(TestServerLayer))
  );
});
