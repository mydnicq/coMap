import type { AuthUser } from "@comap/shared";
import { Authorization, CurrentUser } from "@comap/shared";
import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/http";

/** Fixed user identity provided by the test-only auth boundary. */
export const testAuthUser: AuthUser = { id: "test-user" };

/** HTTP API middleware layer that provides the fixed test user on every request. */
export const testAuthorizationLayer = Layer.succeed(
  Authorization,
  (httpEffect) => Effect.provideService(httpEffect, CurrentUser, testAuthUser)
);

/** Router middleware that provides the fixed test user to MCP requests. */
export const testMcpAuthMiddleware = HttpRouter.middleware<{
  provides: CurrentUser;
}>()((httpEffect) =>
  Effect.provideService(httpEffect, CurrentUser, testAuthUser)
);
