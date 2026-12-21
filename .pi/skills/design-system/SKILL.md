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
- Use `.map-node.diagram-node` with one shape class: `.freeform`, `.process`, `.participant`, `.entity`, `.start`, `.end`, `.decision`, or `.unknown`. Set `--tone`, `left`, `top`, `width`, and `height` inline from the scene.
- Use `.diagram-attributes` and `.diagram-attribute` for entity attribute rows. Use `.diagram-empty` for the centered “This map is empty.” message.
- Render SVG inside `.wires.diagram-wires`. Use `.diagram-lifeline` for sequence lifelines, `.diagram-edge` for connectors, `.diagram-edge-label` for edge labels, `.diagram-cardinality` for `1` and `N` marks, and `.diagram-arrow` for the arrow marker fill.
- Place the zoom controls in `.toolbar.zoom`. Use `.toolbar` and `.tools` for canvas toolbars. Keep the toolbar above canvas content.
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
