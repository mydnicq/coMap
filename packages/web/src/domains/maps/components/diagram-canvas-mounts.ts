import { Effect, Queue, Stream } from "effect";
import { Mount } from "effect/ui";

/** Reports the diagram canvas width and height on mount and on every resize. */
export const ObserveDiagramCanvas = Mount.makeStream(
  "ObserveDiagramCanvas",
  {},
  (node: HTMLElement) =>
    Stream.callback<{ width: number; height: number }>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const measure = () => {
            Queue.offerUnsafe(queue, {
              width: node.clientWidth,
              height: node.clientHeight,
            });
          };
          const observer = new ResizeObserver(measure);
          observer.observe(node);
          measure();
          return observer;
        }),
        (observer) =>
          Effect.sync(() => {
            observer.disconnect();
          })
      )
    )
);

/** Reports diagram wheel deltaY values and prevents the page from scrolling. */
export const ListenDiagramWheel = Mount.makeStream(
  "ListenDiagramWheel",
  {},
  (node: HTMLElement) =>
    Stream.callback<{ deltaY: number }>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          node.addEventListener(
            "wheel",
            (event) => {
              event.preventDefault();
              Queue.offerUnsafe(queue, { deltaY: event.deltaY });
            },
            { passive: false, signal: controller.signal }
          );
          return controller;
        }),
        (controller) =>
          Effect.sync(() => {
            controller.abort();
          })
      )
    )
);
