import { Effect, Queue, Stream } from "effect";
import { Mount } from "effect/ui";

/** Canvas rectangle in viewport pixels reported by ObserveDiagramCanvas. */
export interface DiagramCanvasRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Wheel deltas and modifier keys reported by ListenDiagramWheel. */
export interface DiagramWheelInput {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly ctrl: boolean;
  readonly meta: boolean;
}

/** Reports the diagram canvas rectangle in viewport pixels on mount and on every resize. */
export const ObserveDiagramCanvas = Mount.makeStream(
  "ObserveDiagramCanvas",
  {},
  (node: HTMLElement) =>
    Stream.callback<DiagramCanvasRect>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const measure = () => {
            const rect = node.getBoundingClientRect();
            Queue.offerUnsafe(queue, {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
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

/** Reports diagram wheel deltas and modifier keys and prevents the page from scrolling. */
export const ListenDiagramWheel = Mount.makeStream(
  "ListenDiagramWheel",
  {},
  (node: HTMLElement) =>
    Stream.callback<DiagramWheelInput>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const controller = new AbortController();
          node.addEventListener(
            "wheel",
            (event) => {
              event.preventDefault();
              Queue.offerUnsafe(queue, {
                deltaX: event.deltaX,
                deltaY: event.deltaY,
                ctrl: event.ctrlKey,
                meta: event.metaKey,
              });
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
