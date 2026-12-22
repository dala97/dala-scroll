# DalaScroll

A headless scroll area for Svelte 5. DalaScroll gives you vertical,
horizontal, or two-axis scrolling, bindable scroll state, and optional custom
scrollbars. Content is provided with a snippet, so the component stays out of
your markup and styling decisions.

The primitive keeps native scrolling, native keyboard behavior, and browser
scroll anchoring. Custom scrollbars add pointer dragging and keyboard control
without replacing the scroll container.

<video src="src/lib/assets/spider.webm" controls autoplay loop muted playsinline aria-label="Spider preset preview"></video>

## Installation

```sh
pnpm add dala-scroll
```

For a local build, first generate the distributable files:

```sh
pnpm install
pnpm build
```

The library build uses `@sveltejs/package` and writes the publishable files to
`dist/`. Use `pnpm build:demo` to build the demo SvelteKit app instead. `pnpm
pack` runs the library build automatically and creates a tarball that can be
installed with `pnpm add ./dala-scroll-<version>.tgz`.

## Quick start

Import the component and give the root a constrained size. Without a height or
width, the viewport grows with its content and never scrolls.

```svelte
<script lang="ts">
	import { DalaScroll } from 'dala-scroll';
</script>

<DalaScroll
	orientation="vertical"
	scrollbars="custom"
	visibility="auto"
	viewportProps={{ 'aria-label': 'Activity feed' }}
	class="h-80"
>
	<ul>
		{#each items as item (item.id)}
			<li>{item.title}</li>
		{/each}
	</ul>
</DalaScroll>
```

`orientation` sets which axes scroll. `scrollbars` sets how scrolling is
presented. `class` and `style` apply to the root, and `viewportClass` and
`viewportStyle` apply to the scrolling element.

## Props

All props are optional.

| Prop               | Type                                                            | Default      | Description                                                                          |
| ------------------ | --------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------ |
| `children`         | `Snippet`                                                       | none         | Content rendered inside the scroll viewport.                                         |
| `orientation`      | `'vertical' \| 'horizontal' \| 'both'`                          | `'vertical'` | Axes that can scroll.                                                                |
| `scrollbars`       | `'native' \| 'custom' \| 'none'`                                | `'native'`   | Native scrollbars, headless custom scrollbars, or hidden scrollbars.                 |
| `visibility`       | `'auto' \| 'always' \| 'hover' \| 'scroll'`                     | `'auto'`     | When custom scrollbars are visible. Has no effect on native scrollbars.              |
| `scrollTop`        | `number`                                                        | `undefined`  | Bindable vertical scroll position.                                                   |
| `scrollLeft`       | `number`                                                        | `undefined`  | Bindable horizontal scroll position.                                                 |
| `metrics`          | `DalaScrollMetrics`                                             | `undefined`  | Bindable snapshot of sizes, limits, progress, and edge state.                        |
| `step`             | `number`                                                        | `40`         | Keyboard step in pixels for custom scrollbars.                                       |
| `minThumbSize`     | `number`                                                        | `24`         | Minimum thumb size in pixels.                                                        |
| `scrollingTimeout` | `number`                                                        | `800`        | Fallback delay in milliseconds before the scrolling state ends.                      |
| `wheelAxis`        | `'native' \| 'auto'`                                            | `'native'`   | Vertical wheel behavior: `'auto'` scrolls horizontally when vertical cannot scroll.  |
| `focusable`        | `boolean`                                                       | `true`       | Adds `tabindex="0"` to the viewport so keyboard users can reach it.                  |
| `viewportId`       | `string`                                                        | generated    | ID used by custom scrollbars for `aria-controls`.                                    |
| `scrollbarLabels`  | `{ vertical?: string; horizontal?: string }`                    | English      | Accessible labels for custom scrollbars.                                             |
| `stepper`          | `'none' \| 'arrows'`                                            | `'none'`     | Renders arrow buttons at the ends of each custom track.                              |
| `stepperClass`     | `string`                                                        | none         | Class list applied to each stepper button.                                           |
| `stepperLabels`    | `{ up?: string; down?: string; left?: string; right?: string }` | English      | Accessible labels for the stepper buttons.                                           |
| `class`            | `string`                                                        | none         | Class list for the root element.                                                     |
| `style`            | `string`                                                        | none         | Inline style for the root element.                                                   |
| `viewportClass`    | `string`                                                        | none         | Class list for the viewport element.                                                 |
| `viewportStyle`    | `string`                                                        | none         | Inline style for the viewport element.                                               |
| `scrollbarClass`   | `string`                                                        | none         | Class list applied to each custom scrollbar track.                                   |
| `thumbClass`       | `string`                                                        | none         | Class list applied to each custom scrollbar thumb.                                   |
| `cornerClass`      | `string`                                                        | none         | Class list applied to the corner between two custom scrollbars.                      |
| `rootContent`      | `Snippet`                                                       | none         | Optional snippet rendered inside the root alongside the viewport and scrollbars.     |
| `scrollbarContent` | `Snippet<[DalaScrollScrollbarContext]>`                         | none         | Optional snippet rendered inside each custom scrollbar track.                        |
| `thumbContent`     | `Snippet<[DalaScrollScrollbarContext]>`                         | none         | Optional snippet rendered inside each custom scrollbar thumb.                        |
| `rootProps`        | `HTMLAttributes<HTMLDivElement>`                                | none         | Additional root attributes. `class` and `style` are excluded.                        |
| `viewportProps`    | `HTMLAttributes<HTMLDivElement>`                                | none         | Additional viewport attributes. `id`, `class`, `style`, and `onscroll` are excluded. |
| `onscroll`         | `(event: Event) => void`                                        | none         | Called after every viewport scroll event.                                            |
| `onscrollstart`    | `() => void`                                                    | none         | Called when scrolling starts, including programmatic scrolls.                        |
| `onscrollend`      | `() => void`                                                    | none         | Called when scrolling ends, using the native `scrollend` event when available.       |

## Bindable state

`scrollTop` and `scrollLeft` mirror the viewport position. Write to them to move
the viewport. When the value is out of range, DalaScroll clamps it to the
current limits.

```svelte
<script lang="ts">
	import { DalaScroll, type DalaScrollMetrics } from 'dala-scroll';

	let scrollTop = $state(0);
	let metrics = $state<DalaScrollMetrics>();
</script>

<DalaScroll bind:scrollTop bind:metrics scrollbars="none" class="h-64">
	<p>Content</p>
</DalaScroll>

<p>Progress: {Math.round((metrics?.progressY ?? 0) * 100)}%</p>

<button onclick={() => (scrollTop = 0)}>Back to top</button>
```

`metrics` includes:

- `scrollTop` and `scrollLeft`: current position.
- `maxScrollTop` and `maxScrollLeft`: scroll ranges.
- `viewportWidth`, `viewportHeight`, `contentWidth`, and `contentHeight`:
  measured sizes.
- `progressX` and `progressY`: normalized progress from `0` to `1`.
- `atStartX`, `atEndX`, `atStartY`, and `atEndY`: edge state.
- `canScrollX` and `canScrollY`: whether an axis can scroll.
- `rtl`: whether the viewport uses right-to-left direction.

## Methods

Bind the component instance to call methods from your own controls.

```svelte
<script lang="ts">
	import { DalaScroll } from 'dala-scroll';

	type ScrollApi = {
		scrollToEnd(axis?: 'x' | 'y'): void;
	};

	let scroll = $state<ScrollApi>();
</script>

<DalaScroll bind:this={scroll} class="h-64">
	<p>Content</p>
</DalaScroll>

<button onclick={() => scroll?.scrollToEnd('y')}>Go to end</button>
```

| Method                 | Description                                                   |
| ---------------------- | ------------------------------------------------------------- |
| `scrollTo(options)`    | Calls the native `scrollTo` with `ScrollToOptions`.           |
| `scrollTo(top, left?)` | Moves to an absolute position.                                |
| `scrollBy(options)`    | Calls the native `scrollBy` with `ScrollToOptions`.           |
| `scrollBy(top, left?)` | Moves by a relative amount.                                   |
| `scrollToStart(axis?)` | Moves to the start of an axis. Defaults to the primary axis.  |
| `scrollToEnd(axis?)`   | Moves to the end of an axis. Handles negative RTL positions.  |
| `getViewport()`        | Returns the viewport element, or `undefined` before mounting. |
| `getMetrics()`         | Returns the latest `DalaScrollMetrics` snapshot.              |

Use `'x'` or `'y'` as the axis argument. When you omit it, the primary axis is
`'y'` for vertical and two-axis layouts and `'x'` for horizontal layouts.

`scrollTo` and `scrollBy` forward `behavior: 'smooth'` to the browser:

```svelte
<button onclick={() => scroll?.scrollTo({ top: 0, behavior: 'smooth' })}> Back to top </button>
```

During a smooth scroll, `scrollTop`, `scrollLeft`, and `metrics` update from the
native scroll events. `scrollToStart` and `scrollToEnd` are instant so they can
be composed with `scrollTo` when you need an animated jump.

## Scrollbar modes

`native` keeps the browser scrollbars. The component measures the viewport but
does not draw anything over it. Native bars are owned by the browser: whether
they overlay content, reserve layout space, or fade while idle is controlled by
the OS and browser. On platforms with non-interactive overlay bars, which is
common in Chromium-based browsers on Linux/Wayland, the native bar is only an
indicator: wheel, touch, trackpad, keyboard, and snap still work, but the bar
cannot be dragged with a pointer. Use `custom` when pointer dragging must be
available.

`custom` hides native scrollbars and renders tracks and thumbs that you can
style. The custom scrollbars use ARIA scrollbar roles and support Home, End,
arrow keys, and PageUp/PageDown on both axes. In RTL, the arrows follow the
visual direction and PageDown advances toward the end.

`none` hides scrollbars while keeping wheel, touch, trackpad, and keyboard
scrolling. Use it when scrolling is controlled entirely by your own interface.

If you need classic, always-visible native bars in Chromium-based browsers, style
the viewport through `viewportClass`. This forces the browser to reserve space
for the bars and makes them easier to grab:

```svelte
<DalaScroll scrollbars="native" viewportClass="classic-scrollbars" class="h-64">
	<p>Content</p>
</DalaScroll>

<style>
	.classic-scrollbars::-webkit-scrollbar {
		width: 12px;
		height: 12px;
	}
</style>
```

This pseudo-element is not supported in Firefox, so prefer `custom` when drag
behavior must be consistent across browsers.

The `visibility` prop controls custom scrollbars:

- `auto` shows a bar while the root is hovered or scrolling.
- `always` shows a bar when the axis can scroll.
- `hover` shows a bar only while the root is hovered.
- `scroll` shows a bar only while scrolling, then fades it out.

Custom scrollbar tracks and thumbs stay mounted for each enabled axis, so you
can style them from outside the component. Animate them with CSS transitions,
the Web Animations API, or Svelte transitions on your own bar markup. Visibility
is exposed through `data-visible`, `data-dragging`, and `data-orientation`, so
animations can target state changes without a mounting/unmounting cycle.

## Presets

Presets are opt-in stylesheets published under the `dala-scroll/presets/*`
subpath. Import the stylesheet and add its class to the DalaScroll root. Presets
style custom scrollbars, so use `scrollbars="custom"`; `visibility="always"`
keeps the full effect visible while idle.

```svelte
<script lang="ts">
	import { DalaScrollDust } from 'dala-scroll/presets/dust';
</script>

<DalaScrollDust
	visibility="always"
	style="--dala-scroll-dust-color: #f0abfc"
	viewportProps={{ 'aria-label': 'Activity feed' }}
	class="h-64"
>
	<p>Content</p>
</DalaScrollDust>
```

### Dust preset

`DalaScrollDust` (from `dala-scroll/presets/dust` or `dala-scroll/presets`) wraps
the headless `DalaScroll` primitive with `dala-scroll/presets/dust.css` and
adds a clean translucent glass track with an inward-feathered thumb filled with
layered dust fragments. Fragments sway gently at rest, glide with spring-driven
parallax on scroll, and stir trailing dust motes off the thumb. Hovering or
dragging a thumb increases its opacity. The animation pauses when
`prefers-reduced-motion: reduce` is active, and the forced-colors fallback keeps
the default system thumb.

You can also import only `dala-scroll/presets/dust.css` and pass
`class="dala-scroll-preset-dust"` to `DalaScroll` for CSS-only styling with zero
JavaScript physics.

Set these variables on the root, an ancestor, or in global CSS:

| Property                                 | Default    | Description                                            |
| ---------------------------------------- | ---------- | ------------------------------------------------------ |
| `--dala-scroll-dust-color`               | `#7de8ff`  | Fragment tint and glow color. Derived tones follow it. |
| `--dala-scroll-dust-highlight-color`     | color-mix  | Bright fragment, border, and sheen color.              |
| `--dala-scroll-dust-deep-color`          | color-mix  | Darker fragment color used in the thumb gradient.      |
| `--dala-scroll-dust-opacity`             | `0.72`     | Opacity of the track dust layers.                      |
| `--dala-scroll-dust-speed`               | `9s`       | Base dust drift cycle.                                 |
| `--dala-scroll-dust-grain`               | `52px`     | Repeat size of the dust pattern.                       |
| `--dala-scroll-dust-fleck-size`          | `1.2px`    | Radius of each dust fragment.                          |
| `--dala-scroll-dust-glow-size`           | `14px`     | Thumb glow blur radius.                                |
| `--dala-scroll-dust-blur`                | `6px`      | Backdrop blur radius of tracks and thumbs.             |
| `--dala-scroll-dust-feather`             | `~15px`    | Inward feather distance along the thumb scroll axis.   |
| `--dala-scroll-dust-thickness`           | `0.875rem` | Track thickness.                                       |
| `--dala-scroll-dust-inset`               | `0.25rem`  | Track inset from the viewport edge.                    |
| `--dala-scroll-dust-radius`              | `999px`    | Shared fallback radius for the track and thumb.        |
| `--dala-scroll-dust-track-radius`        | shared     | Track corner radius. Overrides the shared radius.      |
| `--dala-scroll-dust-thumb-radius`        | shared     | Thumb corner radius. Overrides the shared radius.      |
| `--dala-scroll-dust-thumb-opacity`       | `0.78`     | Thumb opacity.                                         |
| `--dala-scroll-dust-thumb-opacity-hover` | `0.96`     | Thumb opacity while hovered or dragged.                |

The dust pattern adapts to `--dala-scroll-dust-thickness`: fragments scatter
across the full cross-axis width inside the track and thumb, and the fragment
radius scales down on thin bars so the dust remains visible instead of being
clipped.

Set `--dala-scroll-dust-radius: 0` to remove the rounding from both the track
and the thumb. Use `--dala-scroll-dust-track-radius` and
`--dala-scroll-dust-thumb-radius` when only one needs a different radius:

```svelte
<!-- Square track with softly rounded thumb -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="dala-scroll-preset-dust h-64"
	style="--dala-scroll-dust-track-radius: 0; --dala-scroll-dust-thumb-radius: 3px"
>
	<p>Content</p>
</DalaScroll>

<!-- No rounding anywhere -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="dala-scroll-preset-dust h-64"
	style="--dala-scroll-dust-radius: 0"
>
	<p>Content</p>
</DalaScroll>
```

Pass `track={false}` (or `dala-scroll-preset-dust--no-track`) to hide the glass
rail, leaving only the feathered thumb. The invisible track still keeps
click-to-jump, dragging, and keyboard focus behavior. Pass `particles={false}`
(or `dala-scroll-preset-dust--no-particles`) to omit the floating dust particle
nodes and pseudo-elements while keeping the frosted glass style and sheen.

```svelte
<DalaScrollDust visibility="always" track={false} particles={false} class="h-64">
	<p>Content</p>
</DalaScrollDust>
```

### Water preset

`DalaScrollWater` (from `dala-scroll/presets/water` or `dala-scroll/presets`)
wraps `DalaScroll` with `dala-scroll/presets/water.css`, hides the track, and
renders a gooey water drop inside each custom thumb. The main drop stretches
along the scroll axis with spring physics, while three smaller droplets lag
behind and detach from the tail on fast scrolls before merging back when
scrolling stops. Motion uses transforms only and pauses when
`prefers-reduced-motion: reduce` is active.

```svelte
<script lang="ts">
	import { DalaScrollWater } from 'dala-scroll/presets/water';
</script>

<DalaScrollWater visibility="always" class="h-64" style="--dala-scroll-water-color: #22d3ee">
	<p>Content</p>
</DalaScrollWater>
```

Set these variables on the root, an ancestor, or in global CSS:

| Property                              | Default    | Description                                   |
| ------------------------------------- | ---------- | --------------------------------------------- |
| `--dala-scroll-water-color`           | `#38bdf8`  | Flat water fill color.                        |
| `--dala-scroll-water-highlight-color` | color-mix  | Focus ring and stepper accent color.          |
| `--dala-scroll-water-opacity`         | `0.88`     | Idle opacity of the water thumb.              |
| `--dala-scroll-water-opacity-hover`   | `1`        | Opacity while hovered or dragged.             |
| `--dala-scroll-water-thickness`       | `0.875rem` | Track thickness and drop scale reference.     |
| `--dala-scroll-water-inset`           | `0.25rem`  | Track inset from the viewport edge.           |
| `--dala-scroll-water-radius`          | `999px`    | Corner radius of the water drop and droplets. |

To remove the rounded pill ends and switch to squared corners on both the main
drop and its trailing droplets, pass `square` on `DalaScrollWater` (or set
`--dala-scroll-water-radius: 0` / `dala-scroll-preset-water--square`):

```svelte
<DalaScrollWater visibility="always" square class="h-64">
	<p>Content</p>
</DalaScrollWater>
```

The gooey SVG filter is injected per instance by `DalaScrollWater` through the
`rootContent` snippet, keeping the core `DalaScroll` primitive completely
decoupled. The forced-colors fallback disables the filter and keeps the default
system thumb.

### Spider preset

`DalaScrollSpider` (from `dala-scroll/presets/spider` or `dala-scroll/presets`)
wraps the headless `DalaScroll` primitive through `scrollbarContent` and renders
eight articulated legs joined at a central hub with no body silhouette. It
generates hidden foothold points on two evenly spaced lines along the track,
one on each side of the scrollbar, with the second line offset by half a cell
so the footholds stay out of alignment. It steps across them as you scroll,
keeps front and rear legs stable on each side, and leaves faint footprints at
touched footholds that fade away after a short delay. At rest, the hub drifts
less than a pixel in a random direction to suggest movement, and stops under
`prefers-reduced-motion: reduce`.

```svelte
<script lang="ts">
	import { DalaScrollSpider } from 'dala-scroll/presets/spider';
</script>

<DalaScrollSpider visibility="always" class="h-64" style="--dala-scroll-spider-color: #e4e4e7">
	<p>Content</p>
</DalaScrollSpider>
```

| Property                             | Default        | Description                                 |
| ------------------------------------ | -------------- | ------------------------------------------- |
| `--dala-scroll-spider-color`         | `currentColor` | Stroke color for the 8 joined legs.         |
| `--dala-scroll-spider-print-color`   | spider color   | Fill color for the fading footprints.       |
| `--dala-scroll-spider-print-opacity` | `0.55`         | Peak opacity of the fading footprints.      |
| `--dala-scroll-spider-leg-width`     | `1.5px`        | Leg stroke width.                           |
| `--dala-scroll-spider-shadow`        | `none`         | Filter for the legs, such as a drop shadow. |
| `--dala-scroll-spider-thickness`     | `1.5rem`       | Track thickness and leg stride span.        |
| `--dala-scroll-spider-inset`         | `0.25rem`      | Track inset from the viewport edge.         |
| `--dala-scroll-spider-opacity`       | `0.85`         | Idle opacity of the spider legs.            |
| `--dala-scroll-spider-opacity-hover` | `1`            | Opacity while hovered or dragged.           |

Pass `side` on `DalaScrollSpider` (or add `dala-scroll-preset-spider--side`)
to use only the outer, wall-side foothold line and draw four legs, giving the
spider a side-view silhouette:

```svelte
<DalaScrollSpider visibility="always" side class="h-64">
	<p>Content</p>
</DalaScrollSpider>
```

Set `--dala-scroll-spider-shadow` to any CSS `filter` value to glow the legs:

```svelte
<DalaScrollSpider
	visibility="always"
	class="h-64"
	style="--dala-scroll-spider-shadow: drop-shadow(0 0 4px rgb(228 228 231 / 0.65))"
>
	<p>Content</p>
</DalaScrollSpider>
```

The SVG overlay is completely decorative (`aria-hidden="true"`), pauses step
animations under `prefers-reduced-motion: reduce`, and is disabled in
`forced-colors: active` so the system thumb remains visible.

## Styling

The root exposes data attributes and CSS custom properties so you can style by
state without adding wrappers.

Root data attributes:

| Attribute           | Description                                   |
| ------------------- | --------------------------------------------- |
| `data-dala-scroll`  | Present on the root element.                  |
| `data-orientation`  | `vertical`, `horizontal`, or `both`.          |
| `data-scrollbars`   | `native`, `custom`, or `none`.                |
| `data-scrolling`    | `true` while scrolling is active.             |
| `data-hovering`     | `true` while the root is hovered.             |
| `data-focus-within` | `true` while focus is inside the root.        |
| `data-rtl`          | `true` when the viewport direction is RTL.    |
| `data-can-scroll-x` | `true` when horizontal scrolling is possible. |
| `data-can-scroll-y` | `true` when vertical scrolling is possible.   |
| `data-at-start-x`   | `true` at the horizontal start edge.          |
| `data-at-end-x`     | `true` at the horizontal end edge.            |
| `data-at-start-y`   | `true` at the vertical start edge.            |
| `data-at-end-y`     | `true` at the vertical end edge.              |

Custom scrollbar data attributes:

| Attribute                    | Description                                    |
| ---------------------------- | ---------------------------------------------- |
| `data-dala-scroll-scrollbar` | Present on each custom scrollbar track.        |
| `data-dala-scroll-thumb`     | Present on each custom scrollbar thumb.        |
| `data-orientation`           | `vertical` or `horizontal`.                    |
| `data-visible`               | `true` while the bar should be visible.        |
| `data-scrollable`            | `true` when the bar's axis can scroll.         |
| `data-dragging`              | `true` while the bar's thumb is being dragged. |
| `data-dala-scroll-corner`    | Present on the corner filler in two-axis mode. |
| `data-dala-scroll-stepper`   | Present on each stepper arrow button.          |
| `data-edge`                  | `start` or `end` on a stepper button.          |
| `data-stepper`               | `none` or `arrows` on the root and tracks.     |

Root CSS custom properties:

- `--dala-scroll-progress-x` and `--dala-scroll-progress-y`: normalized progress
  from `0` to `1`.
- `--dala-scroll-x` and `--dala-scroll-y`: scroll offsets in pixels.

Custom scrollbar CSS custom properties:

| Property                            | Default        | Description                                   |
| ----------------------------------- | -------------- | --------------------------------------------- |
| `--dala-scroll-scrollbar-size`      | `0.625rem`     | Track thickness.                              |
| `--dala-scroll-scrollbar-inset`     | `0.125rem`     | Track inset from the viewport edge.           |
| `--dala-scroll-fade-duration`       | `120ms`        | Opacity transition duration.                  |
| `--dala-scroll-focus-color`         | `currentColor` | Focus outline color for keyboard focus.       |
| `--dala-scroll-thumb-color`         | `currentColor` | Thumb background color.                       |
| `--dala-scroll-thumb-background`    | unset          | Thumb background. Falls back to the color.    |
| `--dala-scroll-thumb-radius`        | `999px`        | Thumb corner radius.                          |
| `--dala-scroll-thumb-opacity`       | `0.35`         | Thumb opacity.                                |
| `--dala-scroll-thumb-opacity-hover` | `0.55`         | Thumb opacity while hovered or dragged.       |
| `--dala-scroll-stepper-size`        | `1rem`         | Size of the arrow buttons and reserved space. |
| `--dala-scroll-stepper-background`  | `transparent`  | Background of the arrow buttons.              |
| `--dala-scroll-stepper-border`      | `0`            | Border shorthand of the arrow buttons.        |
| `--dala-scroll-stepper-color`       | `currentColor` | Color of the arrow glyphs.                    |
| `--dala-scroll-corner-color`        | `transparent`  | Corner background when both bars are present. |

Custom scrollbars overlay the content, so they do not reserve layout space. If
content must stay clear of them, add padding to the viewport.

### Styling the thumb

Use the CSS custom properties for the properties that the component owns:
background, radius, and opacity. `--dala-scroll-thumb-background` accepts any
`background` value, so gradients and layered images work:

```svelte
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="h-64"
	style="--dala-scroll-thumb-background: linear-gradient(180deg, #2dd4bf, #0ea5e9)"
>
	<p>Content</p>
</DalaScroll>
```

Desktop scrollbars are usually square or barely rounded. `--dala-scroll-thumb-radius`
accepts any length, so set `0` for a square thumb or a small value for soft
corners. Pairing a square thumb with a slightly wider track matches desktop
scrollbars:

```svelte
<!-- Square thumb -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="h-64"
	style="--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400)"
>
	<p>Content</p>
</DalaScroll>

<!-- Soft corners and a wider, desktop-style track -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="h-64"
	scrollbarClass="track"
	style="--dala-scroll-thumb-radius: 3px; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-scrollbar-size: 0.875rem; --dala-scroll-scrollbar-inset: 0"
>
	<p>Content</p>
</DalaScroll>
```

A radius larger than half the thumb's short side looks the same as a full pill.
On a 10px track, any radius above about 5px is visually equivalent, so `0` to
`3px` covers the desktop look and the default `999px` covers the pill style.

The component ships its base styles outside of any cascade layer. Tailwind and
other layered utilities therefore cannot override `background` or `border-radius`
on the thumb. Use the variables for those two properties.

`thumbClass` and `scrollbarClass` are still useful for properties the component
does not set. Borders, shadows, filters, and track decoration apply as expected.
Tracks and thumbs use `box-sizing: border-box`, so borders and padding stay
inside the measured track size:

```svelte
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="h-64"
	scrollbarClass="track"
	thumbClass="thumb"
>
	<p>Content</p>
</DalaScroll>

<style>
	:global(.track) {
		background: color-mix(in oklab, var(--color-neutral-500) 15%, transparent);
	}

	:global(.thumb) {
		border: 1px solid rgb(255 255 255 / 0.35);
		box-shadow: 0 0 12px rgb(45 212 191 / 0.5);
		filter: saturate(1.2);
	}
</style>
```

The thumb belongs to the child component, so a plain selector in the parent's `<style>` block does not match it. Use `:global()`, or put the rules in a global stylesheet.

State is available through data attributes, so you can style a thumb while it is
dragged or give the track a hover color:

```css
[data-dala-scroll-scrollbar][data-dragging='true'] .thumb {
	box-shadow: 0 0 16px rgb(45 212 191 / 0.8);
}

[data-dala-scroll-scrollbar][data-visible='true'] .track {
	background: rgb(255 255 255 / 0.06);
}
```

Overrides that target the component's own classes have the same limits as
utility classes: set `background` and `border-radius` through the variables. The
variables cascade, so you can also define them once on an ancestor or in global
CSS for theming.

### Styling the track

`scrollbarClass` applies to every custom track. The component does not set a track
background, so a utility class is enough for a visible rail:

```svelte
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="h-64"
	scrollbarClass="bg-neutral-800"
	style="--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-scrollbar-size: 0.75rem; --dala-scroll-scrollbar-inset: 0.25rem"
>
	<p>Content</p>
</DalaScroll>
```

`visibility="always"` keeps the rail on screen while the axis can scroll. A bar is
only rendered when its axis has a scroll range, so the rail disappears
automatically when the content fits. The other modes are `auto`, `hover`, and
`scroll`.

Avoid padding on the track that pushes the thumb outside the clickable area;
prefer `--dala-scroll-scrollbar-size` when you need a thicker bar.

### Retro arrow buttons

`stepper="arrows"` draws a native button at each end of the track, the way classic
desktop scrollbars do. The component reserves the space the buttons need, so the
thumb never overlaps them:

```svelte
<DalaScroll
	scrollbars="custom"
	visibility="always"
	stepper="arrows"
	class="h-64"
	scrollbarClass="bg-neutral-800"
	style="--dala-scroll-scrollbar-size: 1.25rem; --dala-scroll-scrollbar-inset: 0; --dala-scroll-stepper-size: 1.25rem; --dala-scroll-stepper-background: var(--color-neutral-700); --dala-scroll-stepper-border: 1px solid var(--color-neutral-500); --dala-scroll-stepper-color: var(--color-neutral-200); --dala-scroll-thumb-radius: 0"
>
	<p>Content</p>
</DalaScroll>
```

Each button moves one `step` toward the start or the end of the axis and disables
itself at the edges. They render outside the `role="scrollbar"` element, so they
keep native button semantics and stay reachable with the keyboard.

Set `--dala-scroll-scrollbar-size` and `--dala-scroll-stepper-size` to the same
value for square arrows, the classic look. `--dala-scroll-stepper-size` sets both
the button size and the space reserved in the track, so the two always match.

### Step buttons

The component does not render arrow buttons. Place a button above and below the
area and call `scrollBy`. Disable the edges with `metrics.atStartY` and
`metrics.atEndY`:

```svelte
<script lang="ts">
	import { DalaScroll, type DalaScrollMetrics } from 'dala-scroll';

	let scroll = $state<DalaScroll>();
	let metrics = $state<DalaScrollMetrics>();
	const step = 72;
</script>

<button
	disabled={metrics?.atStartY}
	onclick={() => scroll?.scrollBy({ top: -step, behavior: 'smooth' })}
>
	Up
</button>

<DalaScroll bind:this={scroll} bind:metrics scrollbars="custom" visibility="always" class="h-64">
	<p>Content</p>
</DalaScroll>

<button
	disabled={metrics?.atEndY}
	onclick={() => scroll?.scrollBy({ top: step, behavior: 'smooth' })}
>
	Down
</button>
```

For a horizontal axis, swap `top` for `left`. Metrics update during smooth
scrolling, so the buttons enable and disable as the thumb moves.

### Tailwind CSS

The class props accept plain strings, so Tailwind utilities work without extra
configuration:

```svelte
<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="h-80 rounded-xl border border-neutral-800 bg-neutral-950 [--dala-scroll-thumb-color:var(--color-neutral-400)]"
	viewportClass="p-4"
	scrollbarClass="p-0.5"
	thumbClass="shadow-lg"
>
	<p>Content</p>
</DalaScroll>
```

Theme the built-in scrollbars by overriding the CSS custom properties. You can
do this on the root, on an ancestor, or with a Tailwind arbitrary property:

```svelte
<DalaScroll class="h-64 [--dala-scroll-thumb-color:var(--color-teal-400)]">
	<p>Content</p>
</DalaScroll>
```

For light and dark themes, set the properties in global CSS:

```css
.dala-scroll {
	--dala-scroll-thumb-color: var(--color-neutral-500);
}

@media (prefers-color-scheme: dark) {
	.dala-scroll {
		--dala-scroll-thumb-color: var(--color-neutral-300);
	}
}
```

The demo route (`src/routes/+page.svelte`) uses this combination of utility
classes and CSS properties.

## Accessibility

The viewport is focusable by default so keyboard users can scroll it with the
browser's native controls. Pass `focusable={false}` when your design provides
another way to reach the content.

Custom scrollbars expose `role="scrollbar"`, `aria-controls`,
`aria-orientation`, `aria-valuenow`, and `aria-disabled`. A bar that cannot
scroll on its axis is marked `aria-disabled="true"` and removed from the tab
order. Thumbs are decorative and always `aria-hidden="true"`, so the track
carries the accessible value. Set `scrollbarLabels` to localize the default
labels. Give the viewport an accessible name with `viewportProps`, for example
`{ 'aria-label': 'Results' }`, when the content forms a distinct region.

Custom scrollbars show a visible focus outline for keyboard users. Pointer
drags focus the track without showing the ring, and the next key press restores
it. The viewport draws an inset focus ring so the root's `overflow: hidden`
cannot clip it. The outline color comes from `--dala-scroll-focus-color`, and
forced-colors mode switches the thumb and outline to system colors.
Reduced-motion preferences disable the opacity fade.

## Right-to-left support

In RTL layouts, DalaScroll reads the computed `direction` of the viewport and
uses the modern negative `scrollLeft` range. Progress is still reported from
`0` at the start to `1` at the end, and `scrollToEnd('x')` moves to the correct
edge. When you pass raw positions through `scrollTo` or `scrollBy`, use the
browser's RTL values.

Pointer dragging and track clicks respect direction: dragging the horizontal
thumb left increases progress, and clicking the left side of the track moves
toward the end. Keyboard arrows follow the same visual direction, so `ArrowLeft`
advances toward the end and `ArrowRight` moves back toward the start. PageUp and
PageDown move by 90% of the viewport, with PageDown advancing toward the end. Home
and End always jump to the start and end edges regardless of direction.

## Behavior notes

- Native scrollbars are controlled by the platform. On overlay-scrollbar setups
  they can be non-interactive, so use `custom` when pointer dragging is
  required.
- `contentWidth` and `contentHeight` come from `scrollWidth` and `scrollHeight`,
  so they never report less than the viewport size.
- `scrollLeft` keeps the browser's native value, which is negative in RTL.
  `progressX` is always direction-neutral from `0` at the start to `1` at the end.
- Custom scrollbars overlay the content and do not reserve layout space.
- `onscrollend` uses the native `scrollend` event when the browser supports it.
  `scrollingTimeout` is the fallback when that event is unavailable.
- Smooth scrolling relies on the browser's native `behavior: 'smooth'` and
  updates through normal scroll events.
- Spinning the wheel directly over a custom horizontal scrollbar scrolls
  horizontally without `Shift`. Set `wheelAxis="auto"` to also redirect
  vertical wheel input across the viewport when only the horizontal axis can
  scroll (releasing at edges so parent containers keep scrolling).

## Development

This project uses pnpm. Browser tests run in Chromium, Firefox, and WebKit, so
install the Playwright browsers once before running them.

```sh
pnpm install
pnpm exec playwright install chromium firefox webkit
pnpm dev
pnpm check
pnpm test
pnpm lint
pnpm build
```

`pnpm build` packages the library into `dist/`; use `pnpm build:demo` for the demo app production build.

## Documentation site

The Mintlify site lives in `docs/`. Preview it locally from that directory:

```sh
cd docs
npx mint@latest dev --no-open
```

Run `npx mint@latest validate` before publishing.
