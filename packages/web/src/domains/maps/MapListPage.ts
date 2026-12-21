import { Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Head } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { Icon } from "../../design-system/icons.ts";
import { AppRoute } from "../../routes.ts";
import { mapTypeDisplayName, mapTypeIcon, mapTypeTone } from "./domain.ts";
import { ListMaps } from "./queries.ts";

/** Page that lists the current user's maps with links to each map. */
export const MapListPage = Html.component({
  name: "MapListPage",
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: {
    maps: { query: ListMaps, args: () => ({}) },
  },
})
  .make({
    init: () => ({}),
    update: ($) => $.model,
    head: () => [Head.title("Maps")],
    view: (h) =>
      h.section(
        h.div
          .class("page-top")
          .children(
            h.div.children(
              h.h1("Maps"),
              h.p("Create a map and open it below.")
            ),
            h.a
              .class("btn primary")
              .attr("href", AppRoute.NewMap.href())
              .children(Icon(h, "plus"), "New map")
          ),
        AsyncResult.match(h.queries.maps, {
          onInitial: () => h.p.class("status").children("Loading maps…"),
          onFailure: () =>
            h.div
              .class("notice danger")
              .children(Icon(h, "warning"), h.span("Could not load maps.")),
          onSuccess: ({ value: maps }) =>
            maps.length === 0
              ? h.div
                  .class("card")
                  .children(
                    h.div
                      .class("stack")
                      .children(
                        h.p("No maps yet. Create your first map."),
                        h.a
                          .class("btn primary")
                          .attr("href", AppRoute.NewMap.href())
                          .children(Icon(h, "plus"), "New map")
                      )
                  )
              : h.ul
                  .class("map-list")
                  .attr("aria-label", "Maps")
                  .children(
                    maps.map((map) =>
                      h.li.key(map.id).children(
                        h.a
                          .class("map-row")
                          .attr(
                            "href",
                            AppRoute.Map.href({ params: { id: map.id } })
                          )
                          .children(
                            h.span
                              .class("tile")
                              .attr(
                                "style",
                                `--tone: ${mapTypeTone(map.mapType)}`
                              )
                              .children(Icon(h, mapTypeIcon(map.mapType))),
                            h.span
                              .class("map-row-copy")
                              .children(
                                h.span
                                  .class("map-row-title")
                                  .children(map.title),
                                h.span
                                  .class("map-row-type")
                                  .children(mapTypeDisplayName(map.mapType))
                              ),
                            h.span
                              .class("map-row-arrow")
                              .children(Icon(h, "arrow"))
                          )
                      )
                    )
                  ),
        })
      ),
  })
  .pipe(Component.provide(ListMaps.layer.pipe(Layer.provide(ApiClient.layer))));
