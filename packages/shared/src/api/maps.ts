import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup } from "effect/http-api";

import { MapNotFound } from "../domains/maps/errors.ts";
import {
  CreateMapInput,
  Map,
  MapDetail,
  MapId,
} from "../domains/maps/schemas.ts";
import { Authorization } from "./authorization.ts";

/** HTTP API group for creating, listing, and reading maps. */
export const MapsApiGroup = HttpApiGroup.make("maps")
  .add(
    HttpApiEndpoint.post("createMap", "/", {
      payload: CreateMapInput,
      success: MapDetail,
    }),
    HttpApiEndpoint.get("listMaps", "/", {
      success: Schema.Array(Map),
    }),
    HttpApiEndpoint.get("getMap", "/:id", {
      params: { id: MapId },
      success: MapDetail,
      error: MapNotFound,
    })
  )
  .middleware(Authorization)
  .prefix("/maps");
