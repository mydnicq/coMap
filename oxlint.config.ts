import { recommended } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core, recommended],
  ignorePatterns: [...(core.ignorePatterns ?? []), "dist"],
});
