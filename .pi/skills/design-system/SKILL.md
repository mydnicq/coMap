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
- `packages/web/src/design-system/components.css` defines buttons, fields, inputs, chips, notices, cards, dialogs, presets, brand, nav links, and the theme toggle.
- `packages/web/src/design-system/map-canvas.css` defines canvas, map node, ports, selection, toolbars, pointers, and expanded view.
- `packages/web/src/design-system/app.css` defines app header and main layout, map rows, and node lists.
- `packages/web/src/design-system/icons.ts` exports `IconName`, `Icon(h, name)`, and `BrandMark(h)`.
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

## Add a component

1. Find the matching specimen in `design-system.html`.
2. Add or reuse tokens in `tokens.css`.
3. Add classes to `components.css` or `map-canvas.css`. Keep app-specific layout in `app.css`.
4. Use the component from Effect UI views with the HTML builder.
5. Update this skill when you add a reusable class or helper.
6. Run `bun run check` and `cd packages/web && bun run build`. Verify the result in the browser.
