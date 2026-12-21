import { Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Head } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { AppRoute } from "../../routes.ts";
import { mapTypeDisplayName } from "./domain.ts";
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
        h.h1("Maps"),
        h.p(
          h.a.attr("href", AppRoute.NewMap.href()).children("Create a new map")
        ),
        AsyncResult.match(h.queries.maps, {
          onInitial: () => h.p("Loading maps…"),
          onFailure: () =>
            h.p.attr("role", "alert").children("Could not load maps."),
          onSuccess: ({ value: maps }) =>
            maps.length === 0
              ? h.p("No maps yet. Create your first map.")
              : h.ul
                  .attr("aria-label", "Maps")
                  .children(
                    maps.map((map) =>
                      h.li
                        .key(map.id)
                        .children(
                          h.a
                            .attr(
                              "href",
                              AppRoute.Map.href({ params: { id: map.id } })
                            )
                            .children(
                              map.title,
                              " - ",
                              h.span(mapTypeDisplayName(map.mapType))
                            )
                        )
                    )
                  ),
        })
      ),
  })
  .pipe(Component.provide(ListMaps.layer.pipe(Layer.provide(ApiClient.layer))));
