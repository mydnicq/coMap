/* eslint-disable max-classes-per-file */
import { Api } from "@comap/shared";
import { UiHttpApi } from "effect/ui";

import { ApiClient } from "../../api/client.ts";

/** Query service that lists the current user's maps. */
export class ListMaps extends UiHttpApi.QueryService<ListMaps>()(
  "maps/ListMaps",
  {
    api: Api,
    client: ApiClient,
    group: "maps",
    endpoint: "listMaps",
    staleTime: "30 seconds",
  }
) {}

/** Query service that reads one map with its nodes and edges. */
export class GetMap extends UiHttpApi.QueryService<GetMap>()("maps/GetMap", {
  api: Api,
  client: ApiClient,
  group: "maps",
  endpoint: "getMap",
  staleTime: "30 seconds",
}) {}
