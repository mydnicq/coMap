/* eslint-disable unicorn/throw-new-error */
import { Schema } from "effect";

/** Server-only persistence error that never crosses the public HTTP contract. */
export class PersistenceError extends Schema.TaggedError<PersistenceError>()(
  "Maps.PersistenceError",
  { operation: Schema.String, cause: Schema.Defect() }
) {}
