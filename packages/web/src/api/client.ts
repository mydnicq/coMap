import { Api } from "@comap/shared";
import { Context, Layer } from "effect";
import { HttpApiClient } from "effect/http-api";

/** Context service holding the typed coMap HTTP API client. */
export class ApiClient extends Context.Service<
  ApiClient,
  HttpApiClient.ForApi<typeof Api>
>()("comap/web/ApiClient") {
  /** Layer that builds the API client and requires the platform HTTP client. */
  static readonly layer = Layer.effect(ApiClient, HttpApiClient.make(Api));
}
