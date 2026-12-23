import { MapId } from "@comap/shared";
import type { MapDetail } from "@comap/shared";
import { Layer, Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Head } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { Icon } from "../../design-system/icons.ts";
import { EditMap } from "./commands.ts";
import { DiagramCanvas } from "./components/diagram-canvas.ts";
import { MapTypeIcon } from "./components/map-type-icon.ts";
import { GetMap } from "./queries.ts";

/** Page that shows one map's title and full-space diagram canvas. */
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
        Option.match(AsyncResult.value(queries.map), {
          onNone: () => "Map",
          onSome: (detail) => detail.map.title,
        })
      ),
    ],
    view: (h) => {
      const renderMapDetail = (detail: MapDetail) =>
        h.section.class("map-detail").children(
          h.header
            .class("map-bar")
            .children(
              MapTypeIcon(h, detail.map.mapType, { focusable: true }),
              h.h1(detail.map.title)
            ),
          DiagramCanvas(h, {
            key: detail.map.id,
            props: { detail },
          })
        );
      return AsyncResult.match(h.queries.map, {
        onInitial: () =>
          h.div
            .class("map-detail-message")
            .children(h.p.class("status").children("Loading map…")),
        onFailure: (failure) => {
          const error = AsyncResult.error(failure);
          const notFound =
            Option.isSome(error) && error.value._tag === "MapNotFound";
          if (!notFound && Option.isSome(failure.previousSuccess)) {
            return renderMapDetail(failure.previousSuccess.value.value);
          }
          return h.div
            .class("map-detail-message")
            .children(
              notFound
                ? h.div
                    .class("notice warning")
                    .children(Icon(h, "warning"), h.span("Map not found."))
                : h.div
                    .class("notice danger")
                    .children(
                      Icon(h, "warning"),
                      h.span("Could not load the map.")
                    )
            );
        },
        onSuccess: ({ value: detail }) => renderMapDetail(detail),
      });
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(GetMap.layer, EditMap.layer).pipe(
        Layer.provide(ApiClient.layer)
      )
    )
  );
