import { recommended } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core, recommended],
  ignorePatterns: [...(core.ignorePatterns ?? []), "dist"],
  rules: {
    "unicorn/filename-case": "error",
  },
  overrides: [
    {
      // Migrations use the immutable `<id>_<name>.ts` naming convention.
      files: ["packages/server/migrations/*.ts"],
      rules: {
        "unicorn/filename-case": "off",
      },
    },
  ],
});
