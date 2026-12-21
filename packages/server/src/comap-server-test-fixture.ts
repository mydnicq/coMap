import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { BunHttpServer } from "@effect/platform-bun";
import { Layer } from "effect";

import { makeComapServerLayer } from "./comap-server.ts";

/** Temporary SQLite database on disk with an explicit cleanup function. */
export interface TestComapDatabase {
  readonly databasePath: string;
  readonly removeTestDatabase: () => void;
}

/** Creates a unique temporary directory and SQLite path for one test file. */
export const makeTestComapDatabase = (): TestComapDatabase => {
  const directory = mkdtempSync(path.join(tmpdir(), "comap-test-"));
  return {
    databasePath: path.join(directory, "comap.sqlite"),
    removeTestDatabase: () => {
      rmSync(directory, { force: true, recursive: true });
    },
  };
};

/** Builds the real coMap server over a test HTTP server and HTTP client. */
export const makeTestComapServerLayer = (databasePath: string) =>
  makeComapServerLayer({ databasePath }).pipe(
    Layer.provideMerge(BunHttpServer.layerTest)
  );
