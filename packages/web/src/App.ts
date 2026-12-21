import { MapId } from "@comap/shared";
import { Schema } from "effect";
import { Command, Head, Router, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { CreateMapPage } from "./domains/maps/CreateMapPage.ts";
import { MapDetailPage } from "./domains/maps/MapDetailPage.ts";
import { MapListPage } from "./domains/maps/MapListPage.ts";
import { AppRoute } from "./routes.ts";

const AppNavigation = Router.navigable(AppRoute);

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  CreatedMap: { mapId: MapId },
});

/** Root component that holds the current route and renders the matching page. */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage,
}).make({
  init: ($) => ({ route: $.props.route }),
  update: ($, message) =>
    AppMessage.match(message, {
      ChangedRoute: ({ route }) => ({ route }),
      CreatedMap: ({ mapId }) =>
        $.run(
          AppNavigation.Map.push({ params: { id: mapId } }).pipe(Command.asNoop)
        ),
    }),
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      AppMessage.ChangedRoute({ route })
    ),
  ],
  head: () => [Head.titleTemplate((title) => `${title} · coMap`)],
  view: (h, { route }) =>
    h.div(
      h.header(
        h.nav
          .attr("aria-label", "Main")
          .children(
            h.a.attr("href", AppRoute.Index.href()).children("Maps"),
            " ",
            h.a.attr("href", AppRoute.NewMap.href()).children("New map")
          )
      ),
      h.main(
        AppRoute.match(route, {
          Index: () => MapListPage(h, { key: AppRoute.printPath(route) }),
          NewMap: () =>
            CreateMapPage(h, {
              key: AppRoute.printPath(route),
              onEmit: {
                Created: ({ mapId }) => AppMessage.CreatedMap({ mapId }),
              },
            }),
          Map: (matchedRoute) =>
            MapDetailPage(h, {
              key: AppRoute.printPath(matchedRoute),
              props: { id: matchedRoute.params.id },
            }),
          NotFound: () =>
            h.section(
              h.h1("Page not found"),
              h.p(
                h.a.attr("href", AppRoute.Index.href()).children("Back to maps")
              )
            ),
        })
      )
    ),
});
