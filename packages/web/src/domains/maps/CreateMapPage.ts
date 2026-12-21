import { MapId, MapType } from "@comap/shared";
import { Layer, Schema } from "effect";
import { Command, Component, Head, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { ApiClient } from "../../api/client.ts";
import { Icon } from "../../design-system/icons.ts";
import { AppRoute } from "../../routes.ts";
import { CreateMap } from "./commands.ts";
import { listMapTypePresets, mapTypeIcon, mapTypeTone } from "./domain.ts";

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
      const titleId = h.id("title");
      const creating = h.isRunning(CreateMap) || model.submitting;
      return h.section(
        h.div
          .class("page-top")
          .children(
            h.div.children(
              h.h1("New map"),
              h.p("Name the map and choose its shape.")
            )
          ),
        h.div.class("card").children(
          h.form
            .class("new-map")
            .attr("novalidate", "")
            .on("submit", CreateMapMessage.SubmittedCreateMapForm())
            .children(
              h.label
                .class("field")
                .attr("for", titleId)
                .children(
                  "Title",
                  h.span.class("input").children(
                    h.input
                      .attrs({
                        id: titleId,
                        name: "title",
                        type: "text",
                        placeholder: "Untitled map",
                      })
                      .value(model.title)
                      .on("input", ({ value }) =>
                        CreateMapMessage.UpdatedTitle({ title: value })
                      )
                  )
                ),
              h.fieldset.class("presets").children(
                h.legend("Map type"),
                listMapTypePresets().map((preset) =>
                  h.label.key(preset.mapType).children(
                    h.span
                      .class("tile")
                      .attr("style", `--tone: ${mapTypeTone(preset.mapType)}`)
                      .children(Icon(h, mapTypeIcon(preset.mapType))),
                    h.span.children(
                      preset.displayName,
                      h.small(preset.description)
                    ),
                    h.input
                      .attr("type", "radio")
                      .attr("name", "preset")
                      .attr("value", preset.mapType)
                      .checked(model.mapType === preset.mapType)
                      .on("change", ({ value }) =>
                        CreateMapMessage.SelectedMapType({ value })
                      )
                  )
                )
              ),
              model.error !== null &&
                h.div
                  .class("notice danger")
                  .children(Icon(h, "warning"), h.span(model.error)),
              h.div.class("actions").children(
                h.a
                  .class("btn quiet")
                  .attr("href", AppRoute.Index.href())
                  .children("Cancel"),
                h.button
                  .attr("type", "submit")
                  .class("btn primary")
                  .disabled(model.title.trim() === "" || creating)
                  .children(
                    creating ? "Creating…" : [Icon(h, "plus"), "Create map"]
                  )
              )
            )
        )
      );
    },
  })
  .pipe(
    Component.provide(CreateMap.layer.pipe(Layer.provide(ApiClient.layer)))
  );
