import { HttpApi } from "effect/http-api";

import { MapsApiGroup } from "./maps.ts";

/** Root HTTP API served under `/api` with the maps group. */
export const Api = HttpApi.make("comap").add(MapsApiGroup).prefix("/api");
