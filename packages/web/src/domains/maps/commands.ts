import { Api } from "@comap/shared";
import { UiHttpApi } from "effect/ui";

import { ApiClient } from "../../api/client.ts";
import { ListMaps } from "./queries.ts";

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
