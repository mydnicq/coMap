/* eslint-disable max-classes-per-file, no-redeclare, unicorn/throw-new-error */
import { Context, Schema } from "effect";
import { HttpApiMiddleware } from "effect/http-api";

/** Authenticated user shape provided to HTTP and MCP requests. */
export const AuthUser = Schema.Struct({ id: Schema.String });
/** Type of the authenticated user shape. */
export type AuthUser = typeof AuthUser.Type;

/** Context service that provides the current authenticated user. */
export class CurrentUser extends Context.Service<CurrentUser, AuthUser>()(
  "comap/Authorization/CurrentUser"
) {}

/** Error returned when a request has no valid current user. */
export class Unauthorized extends Schema.TaggedError<Unauthorized>()(
  "Unauthorized",
  { message: Schema.String },
  { httpApiStatus: 401 }
) {}

/** HTTP API middleware that provides the current user for protected endpoints. */
export class Authorization extends HttpApiMiddleware.Service<
  Authorization,
  { provides: CurrentUser; requires: never }
>()("comap/Authorization", { error: Unauthorized }) {}
