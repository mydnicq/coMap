import { MapId, MapType } from "@comap/shared";
import { Layer, Schema } from "effect";
import { Command, Component, Head, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { CreateMap } from "./commands.ts";
import { listMapTypePresets, mapTypeDescription } from "./domain.ts";

const CreateMapMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SelectedMapType: { value: Schema.String },
  SubmittedCreateMapForm: {},
  SucceededCreateMap: { mapId: MapId },
  FailedCreateMap: { message: Schema.String },
});

/** Events emitted by the create map page after a map is created. */
export const CreateMapEvents = UiSchema.TaggedEnum({
  Created: { mapId: MapId },
});

/** Page that shows the create map form and emits `Created` on success. */
export const CreateMapPage = Html.component({
  name: "CreateMapPage",
  model: Schema.Struct({
    title: Schema.String,
    mapType: MapType,
    error: Schema.NullOr(Schema.String),
    submitting: Schema.Boolean,
  }),
  message: CreateMapMessage,
  events: CreateMapEvents,
})
  .make({
    init: () => ({
      title: "",
      mapType: "freeform",
      error: null,
      submitting: false,
    }),
    update: {
      UpdatedTitle: ($, { title }) => $.evolve({ title, error: null }),
      SelectedMapType: ($, { value }) =>
        Schema.is(MapType)(value)
          ? $.evolve({ mapType: value, error: null })
          : $.model,
      SubmittedCreateMapForm: ($) => {
        const title = $.model.title.trim();
        if (title === "" || $.model.submitting) {
          return $.model;
        }
        return $.evolve({ error: null, submitting: true }).run(
          CreateMap.make({
            payload: { title, mapType: $.model.mapType },
          }).pipe(
            Command.match({
              onSuccess: ({ map }) =>
                CreateMapMessage.SucceededCreateMap({ mapId: map.id }),
              onFailure: () =>
                CreateMapMessage.FailedCreateMap({
                  message: "Could not create the map.",
                }),
            })
          )
        );
      },
      SucceededCreateMap: ($, { mapId }) =>
        $.evolve({ submitting: false }).emit(
          CreateMapEvents.Created({ mapId })
        ),
      FailedCreateMap: ($, { message }) =>
        $.evolve({ submitting: false, error: message }),
    },
    head: () => [Head.title("New map")],
    view: (h, model) => {
      const creating = h.isRunning(CreateMap) || model.submitting;
      return h.section(
        h.h1("New map"),
        h.form
          .attr("novalidate", "")
          .on("submit", CreateMapMessage.SubmittedCreateMapForm())
          .children(
            h.div(
              h.label.attr("for", h.id("title")).children("Title"),
              h.input
                .attrs({ id: h.id("title"), name: "title", type: "text" })
                .value(model.title)
                .on("input", ({ value }) =>
                  CreateMapMessage.UpdatedTitle({ title: value })
                )
            ),
            h.div(
              h.label.attr("for", h.id("map-type")).children("Map type"),
              h.select
                .attrs({
                  id: h.id("map-type"),
                  name: "mapType",
                  "aria-describedby": h.id("map-type-description"),
                })
                .value(model.mapType)
                .on("change", ({ value }) =>
                  CreateMapMessage.SelectedMapType({ value })
                )
                .children(
                  listMapTypePresets().map((preset) =>
                    h.option
                      .key(preset.mapType)
                      .attr("value", preset.mapType)
                      .children(preset.displayName)
                  )
                )
            ),
            h.p
              .attr("id", h.id("map-type-description"))
              .children(mapTypeDescription(model.mapType)),
            model.error !== null &&
              h.p.attr("role", "alert").children(model.error),
            h.button
              .attr("type", "submit")
              .disabled(model.title.trim() === "" || creating)
              .children(creating ? "Creating…" : "Create map")
          )
      );
    },
  })
  .pipe(
    Component.provide(CreateMap.layer.pipe(Layer.provide(ApiClient.layer)))
  );
