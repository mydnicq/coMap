import { fileURLToPath } from "node:url";

import { afterAll, assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { makeTestComapDatabase } from "../comap-server-test-fixture.ts";

const mainFilePath = fileURLToPath(new URL("../main.ts", import.meta.url));
const spawnExitTimeoutMs = 5000;
const testTimeoutMs = 10_000;

const testDatabase = makeTestComapDatabase();

afterAll(() => {
  testDatabase.removeTestDatabase();
});

interface MainProcessResult {
  readonly exitCode: number;
  readonly stderr: string;
}

const spawnMainServerUntilExit = async (
  environment: Record<string, string>
): Promise<MainProcessResult> => {
  const child = Bun.spawn([process.execPath, mainFilePath], {
    env: environment,
    stderr: "pipe",
    stdout: "ignore",
  });

  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill();
  }, spawnExitTimeoutMs);

  try {
    const [exitCode, stderr] = await Promise.all([
      child.exited,
      new Response(child.stderr).text(),
    ]);
    if (timedOut) {
      throw new Error("coMap auth test error: spawned main.ts timed out");
    }
    return { exitCode, stderr };
  } finally {
    clearTimeout(timeout);
  }
};

const baseServerEnvironment = {
  DATABASE_PATH: testDatabase.databasePath,
  PATH: process.env.PATH ?? "",
  PORT: "0",
};

describe("Test auth startup integration", () => {
  it.live(
    "Start server with AUTH=test and NODE_ENV=production → exits non-zero with stderr containing coMap auth error: AUTH=test is refused in production.",
    () =>
      Effect.gen(function* startProductionServerWithTestAuth() {
        const result = yield* Effect.promise(
          async () =>
            await spawnMainServerUntilExit({
              ...baseServerEnvironment,
              AUTH: "test",
              NODE_ENV: "production",
            })
        );

        assert.isTrue(result.exitCode !== 0);
        assert.isTrue(
          result.stderr.includes(
            "coMap auth error: AUTH=test is refused in production."
          )
        );
      }),
    testTimeoutMs
  );

  it.live(
    "Start server without AUTH=test → exits non-zero with stderr containing coMap auth error: set AUTH=test for local and test use.",
    () =>
      Effect.gen(function* startServerWithoutTestAuth() {
        const result = yield* Effect.promise(
          async () =>
            await spawnMainServerUntilExit({
              ...baseServerEnvironment,
              NODE_ENV: "test",
            })
        );

        assert.isTrue(result.exitCode !== 0);
        assert.isTrue(
          result.stderr.includes(
            "coMap auth error: set AUTH=test for local and test use."
          )
        );
      }),
    testTimeoutMs
  );
});
