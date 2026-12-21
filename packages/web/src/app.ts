import { MapId } from "@comap/shared";
import { Schema } from "effect";
import { Command, Head, Router, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { BrandMark, Icon } from "./design-system/icons.ts";
import { CreateMapPage } from "./domains/maps/create-map-page.ts";
import { MapDetailPage } from "./domains/maps/map-detail-page.ts";
import { MapListPage } from "./domains/maps/map-list-page.ts";
import { AppRoute } from "./routes.ts";

const AppNavigation = Router.navigable(AppRoute);

const Theme = Schema.Literals(["light", "dark"]);

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  CreatedMap: { mapId: MapId },
  SelectedTheme: { theme: Theme },
});

/** Root component that holds the current route and renders the matching page. */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute, theme: Theme }),
  message: AppMessage,
}).make({
  init: ($) => ({ route: $.props.route, theme: "light" }),
  update: ($, message) =>
    AppMessage.match(message, {
      ChangedRoute: ({ route }) => $.evolve({ route }),
      CreatedMap: ({ mapId }) =>
        $.run(
          AppNavigation.Map.push({ params: { id: mapId } }).pipe(Command.asNoop)
        ),
      SelectedTheme: ({ theme }) => $.evolve({ theme }),
    }),
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      AppMessage.ChangedRoute({ route })
    ),
  ],
  head: ({ model }) => [
    Head.titleTemplate((title) => `${title} · coMap`),
    HtmlHead.lang("en"),
    HtmlHead.htmlData("data-theme", model.theme),
  ],
  view: (h, model) => {
    const isMapRoute = model.route._tag === "Map";
    return h.div.class("app-shell", isMapRoute && "map-shell").children(
      h.header.class("app-header").children(
        h.div.class("page").children(
          h.a
            .class("brand")
            .attr("href", AppRoute.Index.href())
            .children(BrandMark(h), "coMap"),
          h.div.class("nav").children(
            h.a
              .class("nav-link")
              .attr("href", AppRoute.Index.href())
              .attr(
                "aria-current",
                model.route._tag === "Index" ? "page" : undefined
              )
              .children(Icon(h, "nodes"), "Maps"),
            h.a
              .class("nav-link")
              .attr("href", AppRoute.NewMap.href())
              .attr(
                "aria-current",
                model.route._tag === "NewMap" ? "page" : undefined
              )
              .children(Icon(h, "plus"), "New map"),
            h.div
              .class("theme")
              .attr("role", "group")
              .attr("aria-label", "Color scheme")
              .children(
                h.button
                  .attr("type", "button")
                  .attr(
                    "aria-pressed",
                    model.theme === "light" ? "true" : "false"
                  )
                  .on("click", AppMessage.SelectedTheme({ theme: "light" }))
                  .children(Icon(h, "sun"), "Light"),
                h.button
                  .attr("type", "button")
                  .attr(
                    "aria-pressed",
                    model.theme === "dark" ? "true" : "false"
                  )
                  .on("click", AppMessage.SelectedTheme({ theme: "dark" }))
                  .children(Icon(h, "moon"), "Dark")
              )
          )
        )
      ),
      h.main.class("app-main", isMapRoute && "map-main").children(
        h.div.class("page", isMapRoute && "map-page").children(
          AppRoute.match(model.route, {
            Index: () =>
              MapListPage(h, { key: AppRoute.printPath(model.route) }),
            NewMap: () =>
              CreateMapPage(h, {
                key: AppRoute.printPath(model.route),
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
              h.section.children(
                h.div.class("page-top").children(h.h1("Page not found")),
                h.div
                  .class("notice warning")
                  .children(
                    Icon(h, "warning"),
                    h.span("The page does not exist."),
                    h.a
                      .class("btn quiet sm")
                      .attr("href", AppRoute.Index.href())
                      .children("Back to maps")
                  )
              ),
          })
        )
      )
    );
  },
});
