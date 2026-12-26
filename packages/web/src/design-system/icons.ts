import type { Html } from "effect/ui/html";

/** Names of the coMap design system icons. */
export type IconName = keyof typeof iconPaths;

const iconPaths = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7H3z",
  colors:
    "M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.5-3.4A2.2 2.2 0 0 1 16 14h2a3.5 3.5 0 0 0 3-3.6C20.3 6 16.7 3 12 3ZM7 11h.3M10 7.5h.3M15 7.5h.3M17.5 10.5h.3",
  type: "M2 19 8 4l6 15M4.2 14h7.6M16 11c0-2 5.5-2.5 5.5 1v7m0-5c-8-1-7.5 8.5 0 3",
  spacing: "M3 5v14M21 5v14M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3",
  shapes: "M8 3 2 13h12ZM3.5 16h6v6h-6zM21 17.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  buttons: "M12 16H5q-2 0-2-2V7q0-2 2-2h14q2 0 2 2v6M13 11l8 5-4 1-2 4z",
  form: "M9 4h6M9 20h6M12 4v16M8 7H4q-2 0-2 2v6q0 2 2 2h4M16 7h4q2 0 2 2v6q0 2-2 2h-4",
  feedback:
    "M21 13a4 4 0 0 1-4 4H9l-6 4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4zM8 8h8M8 12h5",
  nodes: "M3 3h6v6H3zM15 15h6v6h-6zM6 9v6q0 3 3 3h6M15 3h6v6h-6zM9 6h6",
  new: "M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M18 2v6M15 5h6M8 13h8M8 17h5",
  search: "M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM15.5 15.5 21 21",
  sun: "M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5",
  moon: "M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z",
  download: "M12 3v12M7 10l5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4",
  arrow: "M5 19 19 5M6 5h13v13",
  edgeArrowStraight: "M4 20 20 4M13 4h7v7",
  edgeArrowCurved: "M3 17c4 0 3-10 8-10s5 10 10 10M17 13l4 4-4 4",
  edgeArrowheadNone: "M4 12h16",
  edgeArrowheadStart: "M21 12H9M14 7l-5 5 5 5",
  edgeArrowheadEnd: "M3 12h12M10 7l5 5-5 5",
  edgeArrowheadBoth: "M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5",
  menu: "M3 5h18M3 12h18M3 19h18",
  close: "M5 5l14 14M5 19 19 5",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  expand: "M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5",
  collapse: "M9 4v5H4M15 4v5h5M4 15h5v5M15 20v-5h5",
  select: "M4 3l6.5 17 2.4-7.1L20 10.5Z",
  hand: "M7.8 12V5.8a1.5 1.5 0 0 1 3 0V10m0-4V3.8a1.5 1.5 0 0 1 3 0V10m0-3.7a1.5 1.5 0 0 1 3 0V11m0-2a1.5 1.5 0 0 1 3 0v5.5a7.2 7.2 0 0 1-12.5 5L3 13a1.7 1.7 0 0 1 2.4-2.3L7.8 13",
  reset: "M4 4v5h5M4.6 9a8 8 0 1 1-.2 6",
  undo: "M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12h-4",
  redo: "M15 4l5 5-5 5M20 9H10a6 6 0 0 0 0 12h4",
  bulb: "M9 17c0-4-4-4-4-8a7 7 0 1 1 14 0c0 4-4 4-4 8ZM10 21h4M10 10l2 2 2-2M12 12v5",
  rocket:
    "M8.5 15.5 6 13l4-6q4-5 11-5 0 7-5 11l-6 4zM10 7H6L2 11l4 2M16 13v5l-4 4-2-5M6.5 18q-3 .2-3.5 3 3-.1 3.5-3ZM17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z",
  pen: "M3 21l3-12 8-3 4 4-3 8ZM14 6l3-3 4 4-3 3M3 21l7-7M13 12.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z",
  code: "M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16",
  sparkles: "M10 4Q11 12 19 13 11 14 10 22 9 14 1 13 9 12 10 4ZM19 2v6M16 5h6",
  check: "M5 12l5 5L20 7",
  saved: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6",
  warning:
    "M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 10v4M12 17v.2",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5M12 7.5v.2",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6M14 10v6",
  copy: "M9 9h12v12H9zM15 5V3H3v12h2",
  sequence: "M4 3h5v4H4zM15 3h5v4h-5zM6.5 7v14M17.5 7v14M7 11h10M7 16h10",
  entity: "M2 5h8v14H2zM14 5h8v14h-8zM2 9h8M14 9h8M10 13h4",
  flow: "M9 2h6v6H9zM12 8v5M5 16v-3h14v3M2 16h6v6H2zM16 16h6v6h-6z",
  flowStart: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.5 7.5 16.5 12l-7 4.5Z",
  flowEnd: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 8h8v8H8Z",
  flowProcess: "M3 7h18v10H3z",
  flowDecision: "M12 3 21 12l-9 9-9-9z",
  freeformMap:
    "M11 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM21.5 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM7 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10.5 10.3l5.9-3.9M10.75 13.25l6 2.7M7 14.8l-1.3 3.3",
  sequenceDiagram:
    "M2 2.5h6v4H2zM16 2.5h6v4h-6zM5 6.5v15M19 6.5v15M5 11h11m-2.5-2.5L16 11l-2.5 2.5M19 17.5H8m2.5-2.5L8 17.5l2.5 2.5",
  entityRelationshipDiagram:
    "M1.5 4.5H7v15H1.5zM17 4.5h5.5v15H17zM1.5 8.5H7M17 8.5h5.5M7 13h10M10 10.5v5M17 9.5 13 13l4 3.5",
  flowchart:
    "M4.5 2h3a2.5 2.5 0 0 1 0 5h-3a2.5 2.5 0 0 1 0-5ZM6 7v5M1.5 16.5 6 12l4.5 4.5L6 21zM10.5 16.5H15M15 13.5h7v6h-7zM18.5 13.5V8m-2.5 2.5L18.5 8l2.5 2.5M21 4.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
} as const;

/** Renders one design system icon as decorative SVG. */
export const Icon = <M>(h: Html.H<M>, name: IconName) =>
  h.svg
    .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
    .children(h.path.attr("d", iconPaths[name]));

/** Renders the coMap brand mark. */
export const BrandMark = <M>(h: Html.H<M>) =>
  h.svg
    .attrs({ viewBox: "0 0 32 32", "aria-hidden": "true" })
    .children(
      h.path.attr("d", "M8 16 23 7M8 16l15 9").attr("stroke-width", "4"),
      h.g
        .attr("fill", "var(--paper)")
        .children(
          h.circle.attrs({ cx: "7", cy: "16", r: "5" }),
          h.circle.attrs({ cx: "24", cy: "7", r: "5" }),
          h.circle.attrs({ cx: "24", cy: "25", r: "5" })
        )
    );
