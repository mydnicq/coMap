---
name: design-system
description: Apply the coMap design system to web UI work. Use when adding or changing UI in packages/web, or when reviewing styling, icons, themes, layout, or components.
---

# coMap design system

Read this before any change under `packages/web`.

## Source of truth

- `design-system.html` is the visual and interactive reference. It contains the tokens, component specimens, map nodes, canvas, dialogs, and patterns.
- `packages/web/src/design-system/tokens.css` defines colors, typography, spacing, radii, control heights, and shadows for light and dark themes.
- `packages/web/src/design-system/fonts.css` loads Inter and IBM Plex Mono from local font files.
- `packages/web/src/design-system/base.css` defines element defaults and focus styles.
- `packages/web/src/design-system/components.css` defines buttons, fields, inputs, chips, notices, cards, dialogs, presets, map type icon tiles, brand, nav links, and the theme toggle.
- `packages/web/src/design-system/map-canvas.css` defines canvas, map node, ports, selection, toolbars, pointers, the reference expanded view, and full-size diagram canvas classes.
- `packages/web/src/design-system/app.css` defines the app shell, app header, full-bleed map detail layout, map bar, map rows, and node lists.
- `packages/web/src/design-system/icons.ts` exports `IconName`, `Icon(h, name)`, and `BrandMark(h)`.
- `packages/web/src/domains/maps/components/map-type-icon.ts` exports `MapTypeIcon(h, mapType, options)` for map type icon tiles.
- `packages/web/src/assets/fonts/` holds the font files and the OFL license.

## Rules

- Use tokens from `tokens.css`. Never add a raw color or size when a token exists.
- Reuse existing classes and helpers before adding new ones.
- Use `.btn` and one primary action per task. Use `.btn.quiet` for cancel and `.btn.danger` for destructive actions.
- Wrap form controls with `.field` and `.input`. Use `.presets` for map type radio cards. Show failures in `.notice.danger` and missing resources in `.notice.warning`.
- Use `.chip` for short status labels. Pair color with text or an icon. Use tone classes `.brand`, `.success`, `.warning`, `.danger`, and `.info`.
- Use `.page`, `.page-top`, `.stack`, `.row`, `.actions`, `.split`, and `.card` for layout.
- Render icons with `Icon(h, name)` and the brand with `BrandMark(h)`. Add missing icon paths from `design-system.html` to `icons.ts`.
- Support both themes. Set `data-theme="light"` or `"dark"` on `<html>` with `HtmlHead.htmlData`. Check both themes in the browser.
- Map nodes use `.map-node` and `.tile`. Set `--tone` inline to a token color. Static node cards add `.static`. Canvas markup and classes live in `map-canvas.css`.
- Keep views accessible: labels, `aria-label`, `aria-pressed`, focus-visible, and reduced motion.
- Follow `architecture.md`: views use Queries and Commands. Never call `fetch` in a view.

## Map type icons

- Use `freeformMap`, `sequenceDiagram`, `entityRelationshipDiagram`, and `flowchart` for map types. Keep the generic `nodes`, `sequence`, `entity`, and `flow` icons for diagram node kinds and other design-system UI.
- Render map type icons with `MapTypeIcon(h, mapType, options?)` from `packages/web/src/domains/maps/components/map-type-icon.ts`. Do not rebuild the wrapper inline.
- `MapTypeIcon` renders `.tile.map-type-tile` with `data-map-type`, `data-tooltip`, `aria-label`, and `role="img"`. The tooltip and accessible label use `mapTypeDisplayName(mapType)`. The SVG stays decorative. Do not add a native `title` attribute; use only the design-system tooltip.
- Pass `{ focusable: true }` when the tile must be keyboard-focusable, such as the map detail bar. Show the tooltip only when hovering or focusing the icon itself, not when hovering or focusing the parent map row or preset card.
- `.map-type-tile` uses an 18px icon in a 32px tile, a 14% tone background, and 1.75 SVG stroke width. The foreground is `color-mix(in srgb, var(--tone) var(--stroke-tone), var(--ink))`. Light `--stroke-tone` values: freeform and sequence 78%, ER 70%, flow 63%. Dark theme: all map type tiles use 84%.
- Keep visible map type text only on create-page preset cards. Map list rows and the map detail bar show the map type icon and tooltip only.
- Keep parent containers from clipping the tooltip, and keep the tooltip above other content with a high z-index.

## Full-bleed map detail

- The map route adds `.map-shell` to `.app-shell`, `.map-main` to `.app-main`, and `.map-page` to `.page`. The app header stays visible and does not shrink. On the map route, the app header content spans the full width and aligns with the map bar horizontal padding.
- Use `.map-detail` as the full-size map detail root. It is a flex column that fills the remaining viewport.
- Use `.map-bar` for the slim full-width map bar. Put `MapTypeIcon(h, mapType, { focusable: true })` first and the map title `h1` next. Keep the map bar icon-only for the map type.
- `.canvas.diagram-canvas` fills the remaining width and height with no page padding, no max width, and no rounded corners. It must not switch back to a fixed height in media queries.
- Render loading, error, and not-found states in `.map-detail-message` with page-like padding.
- The map detail diagram canvas has no expand feature. Zoom out, fit, zoom in, pan, wheel zoom, arrow-key pan, and the centered empty message remain. Keep generic `.canvas` and `.canvas.expanded` styles for `design-system.html` only.

## Diagram canvas

- Use `.canvas.diagram-canvas` for a rendered map diagram. It fills the available flex space in the full-bleed map detail layout.
- Use `.diagram-viewport` inside the canvas for pan and zoom pointer handling. It fills the canvas and shows a grab cursor. Add `.dragging` during a drag.
- Set the editor tool with `data-tool` on `.canvas`: `select` moves nodes, `hand` grabs to pan, `node` and `edge` show crosshair cursors. Put editing tools in `.toolbar.tools.diagram-tools` at the top center of the canvas inside `.diagram-top-overlay`. Style the active tool with `.diagram-tools .btn[aria-pressed="true"]`. Keep zoom controls in `.toolbar.zoom` at the bottom right. `.diagram-top-overlay` stacks the toolbar and save status with `pointer-events: none` on the wrapper and auto on its children.
- Use `.map-node.diagram-node` with one shape class: `.freeform`, `.process`, `.participant`, `.entity`, `.start`, `.end`, `.decision`, or `.unknown`. Set `--tone`, `left`, `top`, `width`, and `height` inline from the scene. Diagram node cards show no node kind icon tiles; keep node kind icons in the editing toolbar and map type icons in the map type bar. Keep node padding balanced without the tile.
- Mark selected nodes with `aria-pressed="true"` on `.diagram-node`. Mark selected edges with `data-selected="true"` on `.diagram-edge`. Use `.diagram-edge-hit` as a separate 16px hit path inside `.diagram-wires`; it re-enables pointer events over the stroke.
- Use `.diagram-attributes` and `.diagram-attribute` for entity attribute rows. Use `.diagram-empty` for the centered “This map is empty.” message.
- Render SVG inside `.wires.diagram-wires`. Use `.diagram-lifeline` for sequence lifelines, `.diagram-edge` for connectors, `.diagram-edge-label` for edge labels, `.diagram-cardinality` for `1` and `N` marks, and `.diagram-arrow` for the arrow marker fill.
- Render a second `.wires.diagram-arrow-layer` SVG inside `.world` after the node cards and before resize handles, so arrowheads paint above node borders. Put the marker `<defs>` in this layer and render one `.diagram-edge-arrows` duplicate path per edge with arrowheads, using transparent stroke and pointer-events none. Wire paths keep stroke styling, labels, cardinalities, and hit paths without marker attributes.
- Style edges with the `.diagram-edge` stroke custom property `--edge-stroke` (fallback `--connector`); the selected state still overrides the stroke with `--brand`. Set edge dash arrays inline on the SVG stroke and keep the round line cap. Render arrow marker defs at 16 user-space units with `diagram-arrow` plus a color class: `default`, `blue`, `violet`, `mint`, `amber`, `danger`, or `brand`. `brand` markers match the selected edge stroke; the other classes fill their paths with the matching token (`--connector`, `--blue`, `--violet`, `--mint`, `--amber`, `--danger`).
- Use `.diagram-resize-handle` with `.nw`, `.ne`, `.se`, or `.sw` on positioned node corners. Render `.diagram-edge-handle` as an SVG circle handle, `.diagram-connect-preview` as a dashed brand SVG preview path with the brand arrow marker, and `.diagram-marquee` as an absolute selection rectangle.
- When the edge tool is active, show `.diagram-edge-hint` below the toolbar inside `.diagram-top-overlay` with pointer-events none. Use crosshair cursors and hover outlines on `.diagram-node`. While connecting, add `.connect-source` to the source node and `.connect-target` to the target node under the pointer. A plain click cancels and keeps the edge tool active; so do release on empty space or an invalid self node. Only sequence diagrams allow self-messages after a meaningful drag. Successful connections return to the select tool and select the new edge.
- Edit node labels directly inside the node card, in place. Double-click a node, or press Enter on a selected single node or edge, to start editing. Typing while only selected does nothing. Add `.editing` to `.diagram-node` while editing. Use `.diagram-inline-textarea` (`<textarea>`, `field-sizing: content`, `rows` from newlines, `overflow: hidden`) for node and edge labels; `.diagram-inline-input` stays single-line for ER attribute rows, and `.diagram-inline-select` for selects. Style `.diagram-inline-input`, `.diagram-inline-textarea`, and `.diagram-inline-select` as transparent, borderless, outline-free text that inherits font, size, weight, line-height, color, and alignment; keep no resize handle, popup, panel, card, shadow, background, or visible box. Textareas preserve newlines with `white-space: pre-wrap`. Non-editing node labels also preserve newlines with `white-space: pre-wrap`. While editing, the node uses `height: auto` and a minimum height so new lines expand the card; keep the diamond clip-path on `.decision` and keep entity header and attributes inside the card. Use `.diagram-inline-fields`, `.diagram-inline-row`, `.diagram-inline-control`, and `.diagram-inline-error` inside the card. Freeform and participant nodes replace the label with a textarea. Flow nodes render only the borderless label textarea inside the node; inline editing changes only the label, and the kind stays as selected when the node was created. Entity nodes render the entity name textarea in the header, attribute name and type single-line inputs in `.diagram-entity-attribute-editor` rows, and inline add or remove attribute controls in `.diagram-entity-add-row`. Use `preventDefault: "always"` on control `mousedown` to keep input focus inside the editor. Attach `focusout` commit handling to the inner `.diagram-inline-fields` wrapper, never the node root, so replacing a selected node with its editing node does not commit immediately. Keep focus moving between fields and controls from committing. In a label textarea, Enter inserts a newline; Escape (or Cmd/Ctrl+Enter) commits and exits editing; clicking outside blurs and commits. Single-line attribute inputs and selects commit on Enter, Escape, or outside blur. Keep ER attribute validation errors visible in place without a popup card. Escape while not editing keeps its cancel and clear behavior.
- Edit edges inline at `.diagram-edge-inline-editor`, a zero-size transparent group in the `.world` layer with no popup card or surface box. Place `.diagram-edge-label-input` (a multi-line textarea) directly at the edge `labelPoint` with `transform: translate(-50%, -50%)` and give it the edge label font, size, line-height, color, and alignment with no visible box; it grows with new lines while staying centered. Render non-editing edge labels as one `<tspan>` per line at the label x, 14 world pixels apart from `label.y`, using `sceneEdge.label.lines` or splitting `sceneEdge.label.text` on newlines. Place ER `.diagram-cardinality-select` controls as borderless inline controls at the source and target cardinality positions or endpoint fallbacks. Hide the static label and cardinality marks for the edge being edited. Commit on Escape, Cmd/Ctrl+Enter, or outside blur; Enter inserts a newline in the edge label textarea.
- Show save state in `.diagram-save-status` below the top-center toolbar inside `.diagram-top-overlay`. Set `data-state="saving"`, `"saved"`, or `"error"`. Put any retry button inline as `.btn`.
- Render the floating edge style panel as `.diagram-style-panel` at the top left of `.diagram-canvas`. Group controls with `.diagram-style-section` and caption them with `.diagram-style-label`. Use `.diagram-style-swatches` and `.diagram-style-swatch` buttons for edge colors; set the swatch color with the inline `--swatch` custom property (for example `--swatch: var(--connector)` for default). Use `.diagram-style-options` and `.diagram-style-option` buttons for width and line style choices. Mark the selected swatch and option with `aria-pressed="true"`. Preview widths with `.diagram-style-line.w1`, `.w2`, or `.w4`; preview stroke styles with `.solid`, `.dashed`, or `.dotted`. The line preview uses `currentColor`.
- Use the existing icons for editor controls: `undo`, `redo`, `select`, `hand`, `arrow`, `nodes`, `sequence`, `entity`, `flow`, `plus`, `minus`, `copy`, `trash`, `warning`, `check`, and `saved`. Use `edgeArrowStraight` and `edgeArrowCurved` for edge routing options, and `edgeArrowheadNone`, `edgeArrowheadStart`, `edgeArrowheadEnd`, and `edgeArrowheadBoth` for arrowhead options.
- Build a pure scene with `packages/web/src/domains/maps/components/diagram-scene.ts`. Views render DOM nodes and SVG from that scene. Do not call `fetch` in a view. Do not persist layout state.
- Use tokens and color-mix so diagram styles work in both light and dark themes.
- Keep the canvas accessible: give the canvas and viewport labels with `aria-label`, keep button labels and `title` text, preserve focus-visible styles, and honor reduced motion. The map detail canvas has no expand control or Escape-to-collapse handling.

## Add a component

1. Find the matching specimen in `design-system.html`.
2. Add or reuse tokens in `tokens.css`.
3. Add classes to `components.css` or `map-canvas.css`. Keep app-specific layout in `app.css`.
4. Use the component from Effect UI views with the HTML builder.
5. Update this skill when you add a reusable class or helper.
6. Run `bun run check` and `cd packages/web && bun run build`. Verify the result in the browser.
