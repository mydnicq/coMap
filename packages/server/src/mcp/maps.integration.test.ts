import { Api, MapDetail } from "@comap/shared";
import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { McpClient, McpProtocol } from "effect/ai";
import { FetchHttpClient, HttpServer } from "effect/http";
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

const withTestMcpClient = <A, E, R>(
  run: (client: McpClient.McpClient) => Effect.Effect<A, E, R>
) =>
  Effect.gen(function* connectTestMcpClient() {
    const server = yield* HttpServer.HttpServer;
    const clientLayer = McpClient.layerHttp({
      name: "comap-mcp-integration-test",
      version: "0.1.0",
      protocol: McpProtocol.v2025_11_25,
      url: `${HttpServer.formatAddress(server.address)}/mcp`,
    }).pipe(Layer.provide(FetchHttpClient.layer));

    return yield* Effect.gen(function* runWithMcpClient() {
      const client = yield* McpClient.McpClient;
      return yield* run(client);
    }).pipe(Effect.provide(clientLayer));
  });

describe("Maps MCP integration", () => {
  it.live(
    "List MCP tools → exposes exactly create_map and no authoring tools",
    () =>
      withTestMcpClient((client) =>
        Effect.gen(function* listMcpTools() {
          const tools = yield* client.listTools();

          assert.deepStrictEqual(
            tools.map((tool) => tool.name),
            ["create_map"]
          );
        })
      ).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Call create_map for each of the four types → returns the created map detail with the approved seed rules",
    () =>
      withTestMcpClient((client) =>
        Effect.gen(function* createMapsThroughMcp() {
          const tools = yield* client.listTools();
          const createMapTool = tools.find(
            (tool) => tool.name === "create_map"
          );
          assert.isTrue(createMapTool !== undefined);
          if (createMapTool === undefined) {
            return;
          }

          const cases = [
            {
              mapType: "freeform",
              seedKind: "node",
              title: "MCP freeform map",
            },
            {
              mapType: "flow",
              seedKind: "start",
              title: "MCP flow map",
            },
            {
              mapType: "sequence",
              seedKind: null,
              title: "MCP sequence map",
            },
            {
              mapType: "er",
              seedKind: null,
              title: "MCP er map",
            },
          ] as const;

          for (const testCase of cases) {
            const detail = yield* client.callTool({
              tool: createMapTool,
              schema: MapDetail,
              arguments: {
                title: testCase.title,
                mapType: testCase.mapType,
              },
            });

            assert.strictEqual(detail.map.title, testCase.title);
            assert.strictEqual(detail.map.mapType, testCase.mapType);
            assert.strictEqual(detail.map.schemaVersion, 1);
            assert.strictEqual(detail.edges.length, 0);

            if (testCase.seedKind === null) {
              assert.strictEqual(detail.nodes.length, 0);
            } else {
              assert.strictEqual(detail.nodes.length, 1);
              assert.deepStrictEqual(
                detail.nodes.map((node) => ({
                  kind: node.kind,
                  label: node.label,
                })),
                [{ kind: testCase.seedKind, label: testCase.title }]
              );
            }
          }
        })
      ).pipe(Effect.provide(TestServerLayer))
  );

  it.live(
    "Call create_map with an empty title → returns a tool error result and creates no map",
    () =>
      withTestMcpClient((client) =>
        Effect.gen(function* createMapWithEmptyTitleThroughMcp() {
          const apiClient = yield* HttpApiClient.make(Api);
          const before = yield* apiClient.maps.listMaps();
          const tools = yield* client.listTools();
          const createMapTool = tools.find(
            (tool) => tool.name === "create_map"
          );
          assert.isTrue(createMapTool !== undefined);
          if (createMapTool === undefined) {
            return;
          }

          const result = yield* client.callTool({
            tool: createMapTool,
            arguments: { title: "", mapType: "freeform" },
          });

          assert.isTrue(result.isError === true);
          assert.isTrue(result.content.length > 0);
          const after = yield* apiClient.maps.listMaps();
          assert.strictEqual(after.length, before.length);
          assert.isFalse(after.some((map) => map.title === ""));
        })
      ).pipe(Effect.provide(TestServerLayer))
  );
});
