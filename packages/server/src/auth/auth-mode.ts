/** Resolves the supported test auth mode and refuses unsafe startup environments. */
export const resolveAuthMode = (
  env: Readonly<Record<string, string | undefined>>
): "test" => {
  if (env.NODE_ENV === "production" && env.AUTH === "test") {
    throw new Error("coMap auth error: AUTH=test is refused in production.");
  }
  if (env.AUTH !== "test") {
    throw new Error("coMap auth error: set AUTH=test for local and test use.");
  }
  return "test";
};
