import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { Router } from "effect/ui";
import { BrowserHost, BrowserRouter } from "effect/ui/html";

import { App } from "./App.ts";
import { AppRoute } from "./routes.ts";

const root = document.querySelector<HTMLElement>("#root");
if (root === null) {
  throw new Error("Missing #root element");
}

const Main = BrowserHost.mount(App, Router.props(AppRoute), root).pipe(
  Layer.provide([
    BrowserRouter.layer({ routes: AppRoute }),
    FetchHttpClient.layer,
  ])
);

Layer.launch(Main).pipe(Effect.runFork);
