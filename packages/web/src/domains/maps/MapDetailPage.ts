import { MapId } from "@comap/shared";
import { Layer, Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Head } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { Icon } from "../../design-system/icons.ts";
import { AppRoute } from "../../routes.ts";
import { mapTypeDisplayName, mapTypeTone, nodeKindIcon } from "./domain.ts";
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
      h.section.class("stack").children(
        h.div.children(
          h.a
            .class("btn quiet sm")
            .attr("href", AppRoute.Index.href())
            .children("Back to maps")
        ),
        AsyncResult.match(h.queries.map, {
          onInitial: () => h.p.class("status").children("Loading map…"),
          onFailure: (failure) => {
            const error = AsyncResult.error(failure);
            const notFound =
              Option.isSome(error) && error.value._tag === "MapNotFound";
            return notFound
              ? h.div
                  .class("notice warning")
                  .children(Icon(h, "warning"), h.span("Map not found."))
              : h.div
                  .class("notice danger")
                  .children(
                    Icon(h, "warning"),
                    h.span("Could not load the map.")
                  );
          },
          onSuccess: ({ value: detail }) =>
            h.article.class("stack").children(
              h.div
                .class("page-top")
                .children(
                  h.div.children(
                    h.h1(detail.map.title),
                    h.p(mapTypeDisplayName(detail.map.mapType))
                  )
                ),
              detail.nodes.length === 0
                ? h.div
                    .class("card")
                    .children(
                      h.div
                        .class("stack")
                        .children(h.h2("Nodes"), h.p("No nodes yet."))
                    )
                : h.div.class("stack").children(
                    h.h2("Nodes"),
                    h.ul
                      .class("node-list")
                      .attr("aria-label", "Nodes")
                      .children(
                        detail.nodes.map((node) =>
                          h.li
                            .key(node.id)
                            .class("map-node static")
                            .children(
                              h.span
                                .class("tile")
                                .attr(
                                  "style",
                                  `--tone: ${mapTypeTone(detail.map.mapType)}`
                                )
                                .children(Icon(h, nodeKindIcon(node.kind))),
                              h.span(node.label),
                              h.small(node.kind)
                            )
                        )
                      )
                  )
            ),
        })
      ),
  })
  .pipe(Component.provide(GetMap.layer.pipe(Layer.provide(ApiClient.layer))));
