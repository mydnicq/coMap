/* eslint-disable max-classes-per-file */
/** Shared HTTP API definition and pure map edit operation helper. */
import { Api, applyMapEditOperations } from "@comap/shared";
import { UiHttpApi } from "effect/ui";

/** Typed HTTP client service required by map command layers. */
import { ApiClient } from "../../api/client.ts";
/** Map query services targeted by command cache invalidations, patches, and writes. */
import { GetMap, ListMaps } from "./queries.ts";

/** Command service that creates a map and invalidates the map list query. */
export class CreateMap extends UiHttpApi.CommandService<CreateMap>()(
  "maps/CreateMap",
  {
    api: Api,
    client: ApiClient,
    group: "maps",
    endpoint: "createMap",
    invalidates: () => [ListMaps],
  }
) {}

/**
 * Command service that edits one map in queued operation batches.
 * Patches GetMap optimistically while the request runs, then writes the server map detail on success.
 */
export class EditMap extends UiHttpApi.CommandService<EditMap>()(
  "maps/EditMap",
  {
    api: Api,
    client: ApiClient,
    group: "maps",
    endpoint: "editMap",
    mode: "queue",
    runGroup: ["params"],
    optimistic: (args) => [
      GetMap.patch({ params: { id: args.params.id } }, (detail) =>
        applyMapEditOperations(detail, args.payload.operations)
      ),
    ],
    writes: (detail, args) => [
      GetMap.set({ params: { id: args.params.id } }, detail),
    ],
  }
) {}
