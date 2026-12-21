import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";

const App = Html.component({
  name: "App",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) => h.main(h.h1("coMap")),
});

const root = document.querySelector<HTMLElement>("#root");
if (root === null) {
  throw new Error("Missing #root element");
}

const Main = BrowserHost.mount(App, {}, root);

Layer.launch(Main).pipe(Effect.runFork);
