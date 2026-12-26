import { Database } from "bun:sqlite";

import {
  Api,
  edgeStyleCapabilitiesForMapType,
  MapEdgeId,
  MapId,
  MapNodeId,
  resolveEdgeStyle,
} from "@comap/shared";
import type {
  MapEdgeInput,
  MapEditOperation,
  MapNodeInput,
} from "@comap/shared";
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

const executeRawMapPatch = (mapId: MapId, payload: unknown) =>
  HttpClient.execute(
    HttpClientRequest.patch(`/api/maps/${mapId}`).pipe(
      HttpClientRequest.bodyJsonUnsafe(payload)
    )
  );

const expectMapEditInvalid = (
  mapId: MapId,
  operations: readonly MapEditOperation[]
) =>
  Effect.gen(function* checkInvalidMapEdit() {
    const client = yield* HttpApiClient.make(Api);
    const error = yield* client.maps
      .editMap({ params: { id: mapId }, payload: { operations } })
      .pipe(Effect.flip);
    assert.strictEqual(error._tag, "MapEditInvalid");
    const response = yield* executeRawMapPatch(mapId, { operations });
    assert.strictEqual(response.status, 400);
  });

const makeProcessNodeInput = (id: MapNodeId, label: string): MapNodeInput => ({
  id,
  kind: "process",
  label,
  data: { position: { x: 0, y: 0 } },
  ordinal: null,
});

const makeDiagramNodeInput = (
  id: MapNodeId,
  kind: string,
  label: string,
  data: MapNodeInput["data"] = {}
): MapNodeInput => ({
  id,
  kind,
  label,
  data,
  ordinal: null,
});

const makeDiagramEdgeInput = (input: {
  readonly id: MapEdgeId;
  readonly kind: string;
  readonly label?: string | null;
  readonly sourceNodeId: MapNodeId;
  readonly targetNodeId: MapNodeId;
  readonly data: MapEdgeInput["data"];
}): MapEdgeInput => ({
  id: input.id,
  kind: input.kind,
  label: input.label ?? null,
  sourceNodeId: input.sourceNodeId,
  targetNodeId: input.targetNodeId,
  data: input.data,
  ordinal: null,
});

const makeTransitionEdgeInput = (
  id: MapEdgeId,
  sourceNodeId: MapNodeId,
  targetNodeId: MapNodeId
): MapEdgeInput => ({
  id,
  kind: "transition",
  label: null,
  sourceNodeId,
  targetNodeId,
  data: {},
  ordinal: null,
});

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

  it.live(
    "Edit freeform map → adds, updates, and deletes nodes and edges with diagram data intact",
    () =>
      Effect.gen(function* editFreeformMap() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Editable freeform", mapType: "freeform" },
        });
        const firstNodeId = MapNodeId.make(crypto.randomUUID());
        const secondNodeId = MapNodeId.make(crypto.randomUUID());
        const edgeId = MapEdgeId.make(crypto.randomUUID());
        const firstNodeCreatedAt = "2024-01-02T03:04:05.000Z";
        const firstNodeInput: MapNodeInput = {
          id: firstNodeId,
          kind: "node",
          label: "First node",
          data: {
            position: { x: 40, y: 80 },
            size: { width: 180, height: 72 },
          },
          ordinal: 1,
          createdAt: firstNodeCreatedAt,
        };
        const secondNodeInput: MapNodeInput = {
          id: secondNodeId,
          kind: "node",
          label: "Second node",
          data: {
            position: { x: 320, y: 140 },
            size: { width: 160, height: 64 },
          },
          ordinal: 2,
        };
        const edgeInput: MapEdgeInput = {
          id: edgeId,
          kind: "link",
          label: "Connects",
          sourceNodeId: firstNodeId,
          targetNodeId: secondNodeId,
          data: {
            strokeColor: "blue",
            strokeWidth: 4,
            strokeStyle: "dashed",
            arrowType: "curved",
            arrowheads: "both",
          },
          ordinal: null,
        };

        yield* Effect.sleep("5 millis");
        const added = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              { _tag: "UpsertMapNode", node: firstNodeInput },
              { _tag: "UpsertMapNode", node: secondNodeInput },
              { _tag: "UpsertMapEdge", edge: edgeInput },
            ],
          },
        });

        assert.notStrictEqual(added.map.updatedAt, created.map.updatedAt);
        const addedFirstNode = added.nodes.find(
          (node) => node.id === firstNodeId
        );
        assert.isDefined(addedFirstNode);
        assert.strictEqual(addedFirstNode.label, "First node");
        assert.strictEqual(addedFirstNode.ordinal, 1);
        assert.strictEqual(addedFirstNode.createdAt, firstNodeCreatedAt);
        assert.strictEqual(addedFirstNode.updatedAt, added.map.updatedAt);
        assert.deepStrictEqual(addedFirstNode.data, firstNodeInput.data);

        const addedSecondNode = added.nodes.find(
          (node) => node.id === secondNodeId
        );
        assert.isDefined(addedSecondNode);
        assert.strictEqual(addedSecondNode.createdAt, added.map.updatedAt);
        assert.strictEqual(addedSecondNode.updatedAt, added.map.updatedAt);
        assert.deepStrictEqual(addedSecondNode.data, secondNodeInput.data);

        const addedEdge = added.edges.find((edge) => edge.id === edgeId);
        assert.isDefined(addedEdge);
        assert.strictEqual(addedEdge.label, "Connects");
        assert.strictEqual(addedEdge.sourceNodeId, firstNodeId);
        assert.strictEqual(addedEdge.targetNodeId, secondNodeId);
        assert.strictEqual(addedEdge.createdAt, added.map.updatedAt);
        assert.strictEqual(addedEdge.updatedAt, added.map.updatedAt);
        assert.deepStrictEqual(addedEdge.data, edgeInput.data);

        const updatedFirstNodeData = {
          position: { x: 200, y: 300 },
          size: { width: 220, height: 90 },
        };
        yield* Effect.sleep("5 millis");
        const updated = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  ...firstNodeInput,
                  label: "Renamed first node",
                  data: updatedFirstNodeData,
                  ordinal: 4,
                  createdAt: "2030-01-01T00:00:00.000Z",
                },
              },
              {
                _tag: "UpsertMapEdge",
                edge: { ...edgeInput, label: "Still connects", ordinal: 3 },
              },
            ],
          },
        });

        assert.notStrictEqual(updated.map.updatedAt, added.map.updatedAt);
        const updatedFirstNode = updated.nodes.find(
          (node) => node.id === firstNodeId
        );
        assert.isDefined(updatedFirstNode);
        assert.strictEqual(updatedFirstNode.label, "Renamed first node");
        assert.strictEqual(updatedFirstNode.ordinal, 4);
        assert.strictEqual(updatedFirstNode.createdAt, firstNodeCreatedAt);
        assert.strictEqual(updatedFirstNode.updatedAt, updated.map.updatedAt);
        assert.deepStrictEqual(updatedFirstNode.data, updatedFirstNodeData);

        const updatedEdge = updated.edges.find((edge) => edge.id === edgeId);
        assert.isDefined(updatedEdge);
        assert.strictEqual(updatedEdge.label, "Still connects");
        assert.strictEqual(updatedEdge.ordinal, 3);
        assert.strictEqual(updatedEdge.createdAt, addedEdge.createdAt);
        assert.strictEqual(updatedEdge.updatedAt, updated.map.updatedAt);

        const missingNodeId = MapNodeId.make(crypto.randomUUID());
        const deleted = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              { _tag: "DeleteMapEdge", edgeId },
              { _tag: "DeleteMapEdge", edgeId },
              { _tag: "DeleteMapNode", nodeId: firstNodeId },
              { _tag: "DeleteMapNode", nodeId: missingNodeId },
            ],
          },
        });

        assert.isUndefined(deleted.edges.find((edge) => edge.id === edgeId));
        assert.isUndefined(
          deleted.nodes.find((node) => node.id === firstNodeId)
        );
        const remainingSecondNode = deleted.nodes.find(
          (node) => node.id === secondNodeId
        );
        assert.isDefined(remainingSecondNode);
        assert.deepStrictEqual(remainingSecondNode.data, secondNodeInput.data);

        const reloaded = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.deepStrictEqual(reloaded, deleted);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map node delete → cascades connected edges and returns the updated MapDetail",
    () =>
      Effect.gen(function* deleteNodeCascadesEdges() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Cascade flow", mapType: "flow" },
        });
        const [startNode] = created.nodes;
        assert.isDefined(startNode);
        const firstProcessId = MapNodeId.make(crypto.randomUUID());
        const secondProcessId = MapNodeId.make(crypto.randomUUID());
        const thirdProcessId = MapNodeId.make(crypto.randomUUID());
        const startToFirstEdgeId = MapEdgeId.make(crypto.randomUUID());
        const firstToSecondEdgeId = MapEdgeId.make(crypto.randomUUID());
        const secondToThirdEdgeId = MapEdgeId.make(crypto.randomUUID());

        yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: makeProcessNodeInput(firstProcessId, "First"),
              },
              {
                _tag: "UpsertMapNode",
                node: makeProcessNodeInput(secondProcessId, "Second"),
              },
              {
                _tag: "UpsertMapNode",
                node: makeProcessNodeInput(thirdProcessId, "Third"),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeTransitionEdgeInput(
                  startToFirstEdgeId,
                  startNode.id,
                  firstProcessId
                ),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeTransitionEdgeInput(
                  firstToSecondEdgeId,
                  firstProcessId,
                  secondProcessId
                ),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeTransitionEdgeInput(
                  secondToThirdEdgeId,
                  secondProcessId,
                  thirdProcessId
                ),
              },
            ],
          },
        });

        const deleted = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [{ _tag: "DeleteMapNode", nodeId: firstProcessId }],
          },
        });

        assert.deepStrictEqual(
          deleted.nodes.map((node) => node.id).toSorted(),
          [startNode.id, secondProcessId, thirdProcessId].toSorted()
        );
        assert.deepStrictEqual(
          deleted.edges.map((edge) => edge.id),
          [secondToThirdEdgeId]
        );
        const reloaded = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.deepStrictEqual(reloaded, deleted);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map batch failure → rolls back valid operations and returns MapEditInvalid with HTTP 400",
    () =>
      Effect.gen(function* editMapBatchRollback() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Rollback batch map", mapType: "freeform" },
        });
        const validNodeId = MapNodeId.make(crypto.randomUUID());
        const operations: readonly MapEditOperation[] = [
          {
            _tag: "UpsertMapNode",
            node: {
              id: validNodeId,
              kind: "node",
              label: "Valid node before failure",
              data: {},
              ordinal: null,
            },
          },
          {
            _tag: "UpsertMapNode",
            node: {
              id: MapNodeId.make(crypto.randomUUID()),
              kind: "bogusNodeKind",
              label: "Invalid node",
              data: {},
              ordinal: null,
            },
          },
        ];

        const error = yield* client.maps
          .editMap({
            params: { id: created.map.id },
            payload: { operations },
          })
          .pipe(Effect.flip);
        assert.strictEqual(error._tag, "MapEditInvalid");

        const response = yield* executeRawMapPatch(created.map.id, {
          operations,
        });
        assert.strictEqual(response.status, 400);

        const after = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.deepStrictEqual(after, created);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map invalid kinds, data, or missing endpoint → returns MapEditInvalid with HTTP 400",
    () =>
      Effect.gen(function* editMapValidationErrors() {
        const client = yield* HttpApiClient.make(Api);
        const freeform = yield* client.maps.createMap({
          payload: { title: "Invalid edit map", mapType: "freeform" },
        });
        const [freeformSeed] = freeform.nodes;
        assert.isDefined(freeformSeed);
        const freeformNodeId = MapNodeId.make(crypto.randomUUID());
        const freeformEdgeId = MapEdgeId.make(crypto.randomUUID());

        yield* expectMapEditInvalid(freeform.map.id, [
          {
            _tag: "UpsertMapNode",
            node: {
              id: freeformNodeId,
              kind: "unknownKind",
              label: "Bad kind",
              data: {},
              ordinal: null,
            },
          },
        ]);
        yield* expectMapEditInvalid(freeform.map.id, [
          {
            _tag: "UpsertMapNode",
            node: {
              id: freeformNodeId,
              kind: "node",
              label: "Bad size",
              data: { size: { width: 0, height: 40 } },
              ordinal: null,
            },
          },
        ]);
        yield* expectMapEditInvalid(freeform.map.id, [
          {
            _tag: "UpsertMapEdge",
            edge: {
              id: freeformEdgeId,
              kind: "unknownEdgeKind",
              label: null,
              sourceNodeId: freeformSeed.id,
              targetNodeId: freeformSeed.id,
              data: {},
              ordinal: null,
            },
          },
        ]);
        yield* expectMapEditInvalid(freeform.map.id, [
          {
            _tag: "UpsertMapEdge",
            edge: {
              id: freeformEdgeId,
              kind: "link",
              label: null,
              sourceNodeId: freeformSeed.id,
              targetNodeId: MapNodeId.make(crypto.randomUUID()),
              data: {},
              ordinal: null,
            },
          },
        ]);

        const er = yield* client.maps.createMap({
          payload: { title: "Invalid ER edit map", mapType: "er" },
        });
        const sourceEntityId = MapNodeId.make(crypto.randomUUID());
        const targetEntityId = MapNodeId.make(crypto.randomUUID());
        yield* client.maps.editMap({
          params: { id: er.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  id: sourceEntityId,
                  kind: "entity",
                  label: "Source",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapNode",
                node: {
                  id: targetEntityId,
                  kind: "entity",
                  label: "Target",
                  data: {},
                  ordinal: null,
                },
              },
            ],
          },
        });
        yield* expectMapEditInvalid(er.map.id, [
          {
            _tag: "UpsertMapNode",
            node: {
              id: MapNodeId.make(crypto.randomUUID()),
              kind: "entity",
              label: "Invalid entity",
              data: { attributes: [{ name: "" }] },
              ordinal: null,
            },
          },
        ]);
        yield* expectMapEditInvalid(er.map.id, [
          {
            _tag: "UpsertMapEdge",
            edge: {
              id: MapEdgeId.make(crypto.randomUUID()),
              kind: "relationship",
              label: "invalid",
              sourceNodeId: sourceEntityId,
              targetNodeId: targetEntityId,
              data: { sourceCardinality: "zero", targetCardinality: "many" },
              ordinal: null,
            },
          },
        ]);

        const erAfter = yield* client.maps.getMap({
          params: { id: er.map.id },
        });
        assert.strictEqual(erAfter.nodes.length, 2);
        assert.strictEqual(erAfter.edges.length, 0);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map owned by another user or unknown map → returns MapNotFound with HTTP 404",
    () =>
      Effect.gen(function* editMapNotFound() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Other owner edit map", mapType: "freeform" },
        });
        updateMapOwnerId(
          testDatabase.databasePath,
          created.map.id,
          "another-user"
        );

        const otherOwnerError = yield* client.maps
          .editMap({
            params: { id: created.map.id },
            payload: { operations: [] },
          })
          .pipe(Effect.flip);
        assert.strictEqual(otherOwnerError._tag, "MapNotFound");
        const otherOwnerResponse = yield* executeRawMapPatch(created.map.id, {
          operations: [],
        });
        assert.strictEqual(otherOwnerResponse.status, 404);

        const unknownMapId = MapId.make(crypto.randomUUID());
        const unknownError = yield* client.maps
          .editMap({
            params: { id: unknownMapId },
            payload: { operations: [] },
          })
          .pipe(Effect.flip);
        assert.strictEqual(unknownError._tag, "MapNotFound");
        const unknownResponse = yield* executeRawMapPatch(unknownMapId, {
          operations: [],
        });
        assert.strictEqual(unknownResponse.status, 404);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map → changes map updatedAt and preserves createdAt on existing node updates",
    () =>
      Effect.gen(function* editMapTimestamps() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Timestamp edit map", mapType: "freeform" },
        });
        const [seedNode] = created.nodes;
        assert.isDefined(seedNode);
        yield* Effect.sleep("5 millis");
        const edited = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  id: seedNode.id,
                  kind: "node",
                  label: "Updated seed",
                  data: {
                    position: { x: 5, y: 6 },
                    size: { width: 120, height: 48 },
                  },
                  ordinal: null,
                  createdAt: "2030-01-01T00:00:00.000Z",
                },
              },
            ],
          },
        });

        assert.notStrictEqual(edited.map.updatedAt, created.map.updatedAt);
        assert.strictEqual(edited.map.createdAt, created.map.createdAt);
        const updatedNode = edited.nodes.find(
          (node) => node.id === seedNode.id
        );
        assert.isDefined(updatedNode);
        assert.strictEqual(updatedNode.createdAt, seedNode.createdAt);
        assert.strictEqual(updatedNode.updatedAt, edited.map.updatedAt);
        assert.deepStrictEqual(updatedNode.data, {
          position: { x: 5, y: 6 },
          size: { width: 120, height: 48 },
        });
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map across all four map types → accepts approved node and edge kinds",
    () =>
      Effect.gen(function* editAllMapTypes() {
        const client = yield* HttpApiClient.make(Api);

        const freeform = yield* client.maps.createMap({
          payload: { title: "Editable freeform kinds", mapType: "freeform" },
        });
        const [freeformSeed] = freeform.nodes;
        assert.isDefined(freeformSeed);
        const freeformNodeId = MapNodeId.make(crypto.randomUUID());
        const freeformEdgeId = MapEdgeId.make(crypto.randomUUID());
        const freeformEdited = yield* client.maps.editMap({
          params: { id: freeform.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  id: freeformNodeId,
                  kind: "node",
                  label: "Node",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapEdge",
                edge: {
                  id: freeformEdgeId,
                  kind: "link",
                  label: "Link",
                  sourceNodeId: freeformSeed.id,
                  targetNodeId: freeformNodeId,
                  data: {},
                  ordinal: null,
                },
              },
            ],
          },
        });
        assert.isTrue(
          freeformEdited.nodes.some((node) => node.kind === "node")
        );
        assert.isTrue(
          freeformEdited.edges.some((edge) => edge.kind === "link")
        );

        const sequence = yield* client.maps.createMap({
          payload: { title: "Editable sequence kinds", mapType: "sequence" },
        });
        const participantOneId = MapNodeId.make(crypto.randomUUID());
        const participantTwoId = MapNodeId.make(crypto.randomUUID());
        const messageEdgeId = MapEdgeId.make(crypto.randomUUID());
        const sequenceEdited = yield* client.maps.editMap({
          params: { id: sequence.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  id: participantOneId,
                  kind: "participant",
                  label: "Client",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapNode",
                node: {
                  id: participantTwoId,
                  kind: "participant",
                  label: "Server",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapEdge",
                edge: {
                  id: messageEdgeId,
                  kind: "message",
                  label: "request",
                  sourceNodeId: participantOneId,
                  targetNodeId: participantTwoId,
                  data: {},
                  ordinal: null,
                },
              },
            ],
          },
        });
        assert.deepStrictEqual(
          sequenceEdited.nodes.map((node) => node.kind).toSorted(),
          ["participant", "participant"]
        );
        assert.strictEqual(sequenceEdited.edges[0]?.kind, "message");

        const er = yield* client.maps.createMap({
          payload: { title: "Editable er kinds", mapType: "er" },
        });
        const entityOneId = MapNodeId.make(crypto.randomUUID());
        const entityTwoId = MapNodeId.make(crypto.randomUUID());
        const relationshipEdgeId = MapEdgeId.make(crypto.randomUUID());
        const erEdited = yield* client.maps.editMap({
          params: { id: er.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  id: entityOneId,
                  kind: "entity",
                  label: "Customer",
                  data: {
                    position: { x: 0, y: 0 },
                    size: { width: 220, height: 120 },
                    attributes: [{ name: "id", type: "integer" }],
                  },
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapNode",
                node: {
                  id: entityTwoId,
                  kind: "entity",
                  label: "Order",
                  data: { attributes: [{ name: "total" }] },
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapEdge",
                edge: {
                  id: relationshipEdgeId,
                  kind: "relationship",
                  label: "places",
                  sourceNodeId: entityOneId,
                  targetNodeId: entityTwoId,
                  data: {
                    sourceCardinality: "one",
                    targetCardinality: "many",
                  },
                  ordinal: null,
                },
              },
            ],
          },
        });
        assert.deepStrictEqual(
          erEdited.nodes.map((node) => node.kind).toSorted(),
          ["entity", "entity"]
        );
        const erRelationship = erEdited.edges.find(
          (edge) => edge.id === relationshipEdgeId
        );
        assert.isDefined(erRelationship);
        assert.deepStrictEqual(erRelationship.data, {
          sourceCardinality: "one",
          targetCardinality: "many",
        });
        const customerNode = erEdited.nodes.find(
          (node) => node.id === entityOneId
        );
        assert.isDefined(customerNode);
        assert.deepStrictEqual(customerNode.data, {
          position: { x: 0, y: 0 },
          size: { width: 220, height: 120 },
          attributes: [{ name: "id", type: "integer" }],
        });

        const flow = yield* client.maps.createMap({
          payload: { title: "Editable flow kinds", mapType: "flow" },
        });
        const [startNode] = flow.nodes;
        assert.isDefined(startNode);
        const processNodeId = MapNodeId.make(crypto.randomUUID());
        const decisionNodeId = MapNodeId.make(crypto.randomUUID());
        const endNodeId = MapNodeId.make(crypto.randomUUID());
        const transitionOneId = MapEdgeId.make(crypto.randomUUID());
        const transitionTwoId = MapEdgeId.make(crypto.randomUUID());
        const flowEdited = yield* client.maps.editMap({
          params: { id: flow.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: {
                  id: processNodeId,
                  kind: "process",
                  label: "Process",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapNode",
                node: {
                  id: decisionNodeId,
                  kind: "decision",
                  label: "Decision",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapNode",
                node: {
                  id: endNodeId,
                  kind: "end",
                  label: "End",
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapEdge",
                edge: {
                  id: transitionOneId,
                  kind: "transition",
                  label: null,
                  sourceNodeId: startNode.id,
                  targetNodeId: processNodeId,
                  data: {},
                  ordinal: null,
                },
              },
              {
                _tag: "UpsertMapEdge",
                edge: {
                  id: transitionTwoId,
                  kind: "transition",
                  label: "yes",
                  sourceNodeId: processNodeId,
                  targetNodeId: decisionNodeId,
                  data: {},
                  ordinal: null,
                },
              },
            ],
          },
        });
        assert.deepStrictEqual(
          flowEdited.nodes.map((node) => node.kind).toSorted(),
          ["decision", "end", "process", "start"]
        );
        assert.deepStrictEqual(
          flowEdited.edges.map((edge) => edge.kind),
          ["transition", "transition"]
        );
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit freeform link → persists and returns all edge style fields and allowed values",
    () =>
      Effect.gen(function* editFreeformLinkStyles() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Styled freeform links", mapType: "freeform" },
        });
        const [seedNode] = created.nodes;
        assert.isDefined(seedNode);
        const secondNodeId = MapNodeId.make(crypto.randomUUID());
        const linkStyles = [
          {
            strokeColor: "default",
            strokeWidth: 1,
            strokeStyle: "solid",
            arrowType: "straight",
            arrowheads: "none",
          },
          {
            strokeColor: "blue",
            strokeWidth: 2,
            strokeStyle: "dashed",
            arrowType: "curved",
            arrowheads: "start",
          },
          {
            strokeColor: "violet",
            strokeWidth: 4,
            strokeStyle: "dotted",
            arrowType: "straight",
            arrowheads: "end",
          },
          {
            strokeColor: "mint",
            strokeWidth: 1,
            strokeStyle: "solid",
            arrowType: "curved",
            arrowheads: "both",
          },
          {
            strokeColor: "amber",
            strokeWidth: 2,
            strokeStyle: "dashed",
            arrowType: "straight",
            arrowheads: "none",
          },
          {
            strokeColor: "danger",
            strokeWidth: 4,
            strokeStyle: "dotted",
            arrowType: "curved",
            arrowheads: "start",
          },
        ];
        const linkEdges: readonly MapEdgeInput[] = linkStyles.map((data) =>
          makeDiagramEdgeInput({
            id: MapEdgeId.make(crypto.randomUUID()),
            kind: "link",
            label: null,
            sourceNodeId: seedNode.id,
            targetNodeId: secondNodeId,
            data,
          })
        );

        const edited = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(secondNodeId, "node", "Second node"),
              },
              ...linkEdges.map((edge): MapEditOperation => ({
                _tag: "UpsertMapEdge",
                edge,
              })),
            ],
          },
        });

        for (const edge of linkEdges) {
          const savedEdge = edited.edges.find(
            (candidate) => candidate.id === edge.id
          );
          assert.isDefined(savedEdge);
          assert.deepStrictEqual(savedEdge.data, edge.data);
        }
        const reloaded = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.deepStrictEqual(reloaded, edited);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit sequence message → persists solid and dashed strokes and rejects unsupported edge style fields",
    () =>
      Effect.gen(function* editSequenceMessageStyles() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Styled sequence", mapType: "sequence" },
        });
        const clientNodeId = MapNodeId.make(crypto.randomUUID());
        const serverNodeId = MapNodeId.make(crypto.randomUUID());
        const solidEdgeId = MapEdgeId.make(crypto.randomUUID());
        const dashedEdgeId = MapEdgeId.make(crypto.randomUUID());
        const solidData = { strokeColor: "default", strokeStyle: "solid" };
        const dashedData = { strokeColor: "violet", strokeStyle: "dashed" };

        const edited = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(
                  clientNodeId,
                  "participant",
                  "Client"
                ),
              },
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(
                  serverNodeId,
                  "participant",
                  "Server"
                ),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeDiagramEdgeInput({
                  id: solidEdgeId,
                  kind: "message",
                  label: "sync",
                  sourceNodeId: clientNodeId,
                  targetNodeId: serverNodeId,
                  data: solidData,
                }),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeDiagramEdgeInput({
                  id: dashedEdgeId,
                  kind: "message",
                  label: "async",
                  sourceNodeId: serverNodeId,
                  targetNodeId: clientNodeId,
                  data: dashedData,
                }),
              },
            ],
          },
        });

        const solidEdge = edited.edges.find((edge) => edge.id === solidEdgeId);
        assert.isDefined(solidEdge);
        assert.deepStrictEqual(solidEdge.data, solidData);
        const dashedEdge = edited.edges.find(
          (edge) => edge.id === dashedEdgeId
        );
        assert.isDefined(dashedEdge);
        assert.deepStrictEqual(dashedEdge.data, dashedData);

        for (const invalidData of [
          { strokeStyle: "dotted" },
          { strokeWidth: 2 },
          { arrowType: "straight" },
          { arrowheads: "end" },
        ]) {
          yield* expectMapEditInvalid(created.map.id, [
            {
              _tag: "UpsertMapEdge",
              edge: makeDiagramEdgeInput({
                id: MapEdgeId.make(crypto.randomUUID()),
                kind: "message",
                label: "invalid",
                sourceNodeId: clientNodeId,
                targetNodeId: serverNodeId,
                data: invalidData,
              }),
            },
          ]);
        }

        const reloaded = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.strictEqual(reloaded.edges.length, 2);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit ER relationship → persists color, solid and dashed styles, and cardinalities while rejecting unsupported edge style fields",
    () =>
      Effect.gen(function* editEntityRelationshipStyles() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Styled ER", mapType: "er" },
        });
        const customerNodeId = MapNodeId.make(crypto.randomUUID());
        const orderNodeId = MapNodeId.make(crypto.randomUUID());
        const solidEdgeId = MapEdgeId.make(crypto.randomUUID());
        const dashedEdgeId = MapEdgeId.make(crypto.randomUUID());
        const solidData = {
          sourceCardinality: "one",
          targetCardinality: "many",
          strokeColor: "blue",
          strokeStyle: "solid",
        };
        const dashedData = {
          sourceCardinality: "many",
          targetCardinality: "many",
          strokeColor: "amber",
          strokeStyle: "dashed",
        };

        const edited = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(
                  customerNodeId,
                  "entity",
                  "Customer"
                ),
              },
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(orderNodeId, "entity", "Order"),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeDiagramEdgeInput({
                  id: solidEdgeId,
                  kind: "relationship",
                  label: "places",
                  sourceNodeId: customerNodeId,
                  targetNodeId: orderNodeId,
                  data: solidData,
                }),
              },
              {
                _tag: "UpsertMapEdge",
                edge: makeDiagramEdgeInput({
                  id: dashedEdgeId,
                  kind: "relationship",
                  label: "relates",
                  sourceNodeId: orderNodeId,
                  targetNodeId: customerNodeId,
                  data: dashedData,
                }),
              },
            ],
          },
        });

        const solidEdge = edited.edges.find((edge) => edge.id === solidEdgeId);
        assert.isDefined(solidEdge);
        assert.deepStrictEqual(solidEdge.data, solidData);
        const dashedEdge = edited.edges.find(
          (edge) => edge.id === dashedEdgeId
        );
        assert.isDefined(dashedEdge);
        assert.deepStrictEqual(dashedEdge.data, dashedData);

        for (const invalidData of [
          { strokeStyle: "dotted" },
          { strokeWidth: 2 },
          { arrowType: "straight" },
          { arrowheads: "none" },
        ]) {
          yield* expectMapEditInvalid(created.map.id, [
            {
              _tag: "UpsertMapEdge",
              edge: makeDiagramEdgeInput({
                id: MapEdgeId.make(crypto.randomUUID()),
                kind: "relationship",
                label: "invalid",
                sourceNodeId: customerNodeId,
                targetNodeId: orderNodeId,
                data: invalidData,
              }),
            },
          ]);
        }

        const reloaded = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.strictEqual(reloaded.edges.length, 2);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit flowchart transition → persists color, width, all styles, and arrow types while rejecting arrowheads",
    () =>
      Effect.gen(function* editFlowTransitionStyles() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Styled flow", mapType: "flow" },
        });
        const [startNode] = created.nodes;
        assert.isDefined(startNode);
        const processNodeId = MapNodeId.make(crypto.randomUUID());
        const transitionStyles = [
          {
            strokeColor: "default",
            strokeWidth: 1,
            strokeStyle: "solid",
            arrowType: "straight",
          },
          {
            strokeColor: "blue",
            strokeWidth: 2,
            strokeStyle: "dashed",
            arrowType: "curved",
          },
          {
            strokeColor: "danger",
            strokeWidth: 4,
            strokeStyle: "dotted",
            arrowType: "straight",
          },
        ];
        const transitionEdges: readonly MapEdgeInput[] = transitionStyles.map(
          (data) =>
            makeDiagramEdgeInput({
              id: MapEdgeId.make(crypto.randomUUID()),
              kind: "transition",
              label: null,
              sourceNodeId: startNode.id,
              targetNodeId: processNodeId,
              data,
            })
        );

        const edited = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(processNodeId, "process", "Process"),
              },
              ...transitionEdges.map((edge): MapEditOperation => ({
                _tag: "UpsertMapEdge",
                edge,
              })),
            ],
          },
        });

        for (const edge of transitionEdges) {
          const savedEdge = edited.edges.find(
            (candidate) => candidate.id === edge.id
          );
          assert.isDefined(savedEdge);
          assert.deepStrictEqual(savedEdge.data, edge.data);
        }

        for (const invalidData of [
          { arrowheads: "end" },
          { arrowheads: "none" },
        ]) {
          yield* expectMapEditInvalid(created.map.id, [
            {
              _tag: "UpsertMapEdge",
              edge: makeDiagramEdgeInput({
                id: MapEdgeId.make(crypto.randomUUID()),
                kind: "transition",
                label: "invalid",
                sourceNodeId: startNode.id,
                targetNodeId: processNodeId,
                data: invalidData,
              }),
            },
          ]);
        }

        const reloaded = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        assert.strictEqual(reloaded.edges.length, transitionEdges.length);
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Edit map with invalid edge style values → rejects with HTTP 400 and rolls back the batch",
    () =>
      Effect.gen(function* editInvalidEdgeStyleRollback() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Invalid edge styles", mapType: "freeform" },
        });
        const [seedNode] = created.nodes;
        assert.isDefined(seedNode);
        const targetNodeId = MapNodeId.make(crypto.randomUUID());
        const baseline = yield* client.maps.editMap({
          params: { id: created.map.id },
          payload: {
            operations: [
              {
                _tag: "UpsertMapNode",
                node: makeDiagramNodeInput(targetNodeId, "node", "Target node"),
              },
            ],
          },
        });

        const invalidStyleCases = [
          { label: "color", data: { strokeColor: "pink" } },
          { label: "width", data: { strokeWidth: 3 } },
          { label: "style", data: { strokeStyle: "double" } },
        ];
        for (const invalidCase of invalidStyleCases) {
          yield* expectMapEditInvalid(created.map.id, [
            {
              _tag: "UpsertMapNode",
              node: makeDiagramNodeInput(
                MapNodeId.make(crypto.randomUUID()),
                "node",
                `Rollback node for ${invalidCase.label}`
              ),
            },
            {
              _tag: "UpsertMapEdge",
              edge: makeDiagramEdgeInput({
                id: MapEdgeId.make(crypto.randomUUID()),
                kind: "link",
                label: "invalid style",
                sourceNodeId: seedNode.id,
                targetNodeId,
                data: invalidCase.data,
              }),
            },
          ]);
          const after = yield* client.maps.getMap({
            params: { id: created.map.id },
          });
          assert.deepStrictEqual(after, baseline);
        }
      }).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Read old empty edge data → validates and resolves defaults and capabilities from shared helpers",
    () =>
      Effect.gen(function* readOldEmptyEdgeData() {
        const client = yield* HttpApiClient.make(Api);
        const created = yield* client.maps.createMap({
          payload: { title: "Legacy edge data", mapType: "freeform" },
        });
        const [seedNode] = created.nodes;
        assert.isDefined(seedNode);
        const targetNodeId = insertMapNode({
          mapId: created.map.id,
          kind: "node",
          label: "Legacy target",
          data: {},
        });
        const edgeId = insertMapEdge({
          mapId: created.map.id,
          kind: "link",
          label: "legacy",
          sourceNodeId: seedNode.id,
          targetNodeId,
          data: {},
        });

        const detail = yield* client.maps.getMap({
          params: { id: created.map.id },
        });
        const legacyEdge = detail.edges.find((edge) => edge.id === edgeId);
        assert.isDefined(legacyEdge);
        assert.deepStrictEqual(legacyEdge.data, {});

        assert.deepStrictEqual(resolveEdgeStyle("freeform", legacyEdge.data), {
          strokeColor: "default",
          strokeWidth: 2,
          strokeStyle: "solid",
          arrowType: "curved",
          arrowheads: "none",
        });
        assert.deepStrictEqual(resolveEdgeStyle("sequence", {}), {
          strokeColor: "default",
          strokeWidth: 2,
          strokeStyle: "solid",
          arrowType: "straight",
          arrowheads: "end",
        });
        assert.deepStrictEqual(resolveEdgeStyle("er", {}), {
          strokeColor: "default",
          strokeWidth: 2,
          strokeStyle: "solid",
          arrowType: "straight",
          arrowheads: "none",
        });
        assert.deepStrictEqual(resolveEdgeStyle("flow", {}), {
          strokeColor: "default",
          strokeWidth: 2,
          strokeStyle: "solid",
          arrowType: "straight",
          arrowheads: "end",
        });
        assert.deepStrictEqual(
          resolveEdgeStyle("sequence", {
            strokeColor: "mint",
            strokeStyle: "dotted",
            strokeWidth: 4,
            arrowType: "curved",
            arrowheads: "both",
          }),
          {
            strokeColor: "mint",
            strokeWidth: 2,
            strokeStyle: "solid",
            arrowType: "straight",
            arrowheads: "end",
          }
        );
        assert.deepStrictEqual(
          resolveEdgeStyle("flow", {
            strokeColor: "amber",
            strokeWidth: 4,
            strokeStyle: "dotted",
            arrowType: "curved",
            arrowheads: "start",
          }),
          {
            strokeColor: "amber",
            strokeWidth: 4,
            strokeStyle: "dotted",
            arrowType: "curved",
            arrowheads: "end",
          }
        );

        const freeformCapabilities =
          edgeStyleCapabilitiesForMapType("freeform");
        assert.deepStrictEqual(freeformCapabilities.strokeColors, [
          "default",
          "blue",
          "violet",
          "mint",
          "amber",
          "danger",
        ]);
        assert.deepStrictEqual(freeformCapabilities.strokeWidths, [1, 2, 4]);
        assert.deepStrictEqual(freeformCapabilities.strokeStyles, [
          "solid",
          "dashed",
          "dotted",
        ]);
        assert.deepStrictEqual(freeformCapabilities.arrowTypes, [
          "straight",
          "curved",
        ]);
        assert.deepStrictEqual(freeformCapabilities.arrowheads, [
          "none",
          "start",
          "end",
          "both",
        ]);

        const sequenceCapabilities =
          edgeStyleCapabilitiesForMapType("sequence");
        assert.deepStrictEqual(sequenceCapabilities.strokeWidths, []);
        assert.deepStrictEqual(sequenceCapabilities.strokeStyles, [
          "solid",
          "dashed",
        ]);
        assert.deepStrictEqual(sequenceCapabilities.arrowTypes, []);
        assert.deepStrictEqual(sequenceCapabilities.arrowheads, []);

        const erCapabilities = edgeStyleCapabilitiesForMapType("er");
        assert.deepStrictEqual(erCapabilities.strokeWidths, []);
        assert.deepStrictEqual(erCapabilities.strokeStyles, [
          "solid",
          "dashed",
        ]);
        assert.deepStrictEqual(erCapabilities.arrowTypes, []);
        assert.deepStrictEqual(erCapabilities.arrowheads, []);

        const flowCapabilities = edgeStyleCapabilitiesForMapType("flow");
        assert.deepStrictEqual(flowCapabilities.strokeWidths, [1, 2, 4]);
        assert.deepStrictEqual(flowCapabilities.strokeStyles, [
          "solid",
          "dashed",
          "dotted",
        ]);
        assert.deepStrictEqual(flowCapabilities.arrowTypes, [
          "straight",
          "curved",
        ]);
        assert.deepStrictEqual(flowCapabilities.arrowheads, []);
      }).pipe(Effect.provide(TestServerLayer))
  );
});
