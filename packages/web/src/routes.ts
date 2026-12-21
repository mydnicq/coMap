import { MapId } from "@comap/shared";
import { Route } from "effect/ui";

/** Typed client routes for the coMap web app, with the catch-all route last. */
export const AppRoute = Route.union({
  Index: Route.make("/"),
  NewMap: Route.make("/maps/new"),
  Map: Route.make("/maps/:id", { params: { id: MapId } }),
  NotFound: Route.make("/*"),
});
