import { MapId } from "@comap/shared";
import { Layer, Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Head } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { AppRoute } from "../../routes.ts";
import { mapTypeDisplayName } from "./domain.ts";
import { GetMap } from "./queries.ts";

/** Page that shows one map's title, type, and nodes. */
export const MapDetailPage = Html.component({
  name: "MapDetailPage",
  props: Schema.Struct({ id: MapId }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: {
    map: {
      query: GetMap,
      args: ({ props }) => ({ params: { id: props.id } }),
    },
  },
})
  .make({
    init: () => ({}),
    update: ($) => $.model,
    head: ({ queries }) => [
      Head.title(
        AsyncResult.isSuccess(queries.map) ? queries.map.value.map.title : "Map"
      ),
    ],
    view: (h) =>
      h.section(
        h.p(h.a.attr("href", AppRoute.Index.href()).children("Back to maps")),
        AsyncResult.match(h.queries.map, {
          onInitial: () => h.p("Loading map…"),
          onFailure: (failure) => {
            const error = AsyncResult.error(failure);
            const notFound =
              Option.isSome(error) && error.value._tag === "MapNotFound";
            return notFound
              ? h.p("Map not found.")
              : h.p.attr("role", "alert").children("Could not load the map.");
          },
          onSuccess: ({ value: detail }) =>
            h.article(
              h.h1(detail.map.title),
              h.p(mapTypeDisplayName(detail.map.mapType)),
              h.h2("Nodes"),
              detail.nodes.length === 0
                ? h.p("No nodes yet.")
                : h.ul
                    .attr("aria-label", "Nodes")
                    .children(
                      detail.nodes.map((node) =>
                        h.li
                          .key(node.id)
                          .children(
                            h.strong(node.kind),
                            " ",
                            h.span(node.label)
                          )
                      )
                    )
            ),
        })
      ),
  })
  .pipe(Component.provide(GetMap.layer.pipe(Layer.provide(ApiClient.layer))));
