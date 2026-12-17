<script lang="ts">
	import '#lib/presets/dust.css';
	import '#lib/presets/water.css';
	import {
		DalaScroll,
		type DalaScrollAxis,
		type DalaScrollMetrics,
		type DalaScrollScrollbars,
		type DalaScrollVisibility
	} from '#lib';

	type PresetId = 'dust' | 'water';

	type DemoItem = {
		id: number;
		title: string;
		description: string;
	};

	type ScrollApi = {
		scrollTo(options: ScrollToOptions): void;
		scrollBy(options: ScrollToOptions): void;
		scrollToStart(axis?: DalaScrollAxis): void;
		scrollToEnd(axis?: DalaScrollAxis): void;
	};

	type ThumbVariant = {
		id: string;
		title: string;
		description: string;
		style: string;
		thumbClass?: string;
		scrollbarClass?: string;
	};

	type ThumbPreset = {
		id: string;
		label: string;
		radius: number;
		opacity: number;
		size: number;
		color: string;
	};

	const cardClass =
		'flex min-w-0 flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5';
	const buttonClass =
		'rounded-lg border border-neutral-700 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-neutral-800';
	const playgroundActiveColor = '#22d3ee';

	const rows: DemoItem[] = Array.from({ length: 24 }, (_, index) => ({
		id: index + 1,
		title: `Row ${String(index + 1).padStart(2, '0')}`,
		description: 'A resizable item used to demonstrate vertical scrolling.'
	}));

	const columns: DemoItem[] = Array.from({ length: 12 }, (_, index) => ({
		id: index + 1,
		title: `Column ${index + 1}`,
		description: 'Horizontal content stays in a single row.'
	}));

	const cells: DemoItem[] = Array.from({ length: 60 }, (_, index) => ({
		id: index + 1,
		title: `Cell ${index + 1}`,
		description: 'Scrollable on both axes.'
	}));

	const scrollbarOptions: DalaScrollScrollbars[] = ['native', 'custom', 'none'];
	const visibilityOptions: DalaScrollVisibility[] = ['auto', 'always', 'hover', 'scroll'];

	const thumbVariants: ThumbVariant[] = [
		{
			id: 'gradient',
			title: 'Gradient',
			description: '--dala-scroll-thumb-background',
			style:
				'--dala-scroll-thumb-opacity: 0.9; --dala-scroll-thumb-background: linear-gradient(180deg, #2dd4bf, #6366f1)'
		},
		{
			id: 'outline',
			title: 'Outline',
			description: 'thumbClass · border',
			style: '--dala-scroll-thumb-color: var(--color-teal-400); --dala-scroll-thumb-opacity: 0.15',
			thumbClass: 'border-2 border-teal-400/70'
		},
		{
			id: 'glow',
			title: 'Glow',
			description: 'thumbClass · shadow',
			style: '--dala-scroll-thumb-color: var(--color-teal-400)',
			thumbClass: 'shadow-[0_0_16px_rgba(45,212,191,0.85)]'
		},
		{
			id: 'square',
			title: 'Square',
			description: '--dala-scroll-thumb-radius: 0',
			style:
				'--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-opacity: 0.8; --dala-scroll-thumb-color: var(--color-neutral-400)'
		},
		{
			id: 'soft',
			title: 'Soft',
			description: '--dala-scroll-thumb-radius: 3px',
			style:
				'--dala-scroll-thumb-radius: 3px; --dala-scroll-thumb-opacity: 0.6; --dala-scroll-thumb-color: var(--color-neutral-400)'
		},
		{
			id: 'desktop',
			title: 'Desktop',
			description: 'Square thumb · wide track',
			style:
				'--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-opacity: 1; --dala-scroll-thumb-color: var(--color-neutral-500); --dala-scroll-scrollbar-size: 0.875rem; --dala-scroll-scrollbar-inset: 0',
			scrollbarClass: 'bg-neutral-800'
		}
	];

	const thumbPresets: ThumbPreset[] = [
		{ id: 'pill', label: 'Pill', radius: 20, opacity: 0.35, size: 10, color: '#d4d4d4' },
		{ id: 'soft', label: 'Soft', radius: 3, opacity: 0.6, size: 10, color: '#a3a3a3' },
		{ id: 'square', label: 'Square', radius: 0, opacity: 0.8, size: 10, color: '#a3a3a3' },
		{ id: 'desktop', label: 'Desktop', radius: 0, opacity: 1, size: 14, color: '#737373' }
	];

	const scrollbarModes = [
		{
			name: 'native',
			summary: 'Browser-owned bars',
			detail:
				'Keeps the scrollbars drawn by the platform. Overlay behavior, reserved space, and idle fading stay under OS and browser control. Wheel, touch, keyboard, and snap keep working.'
		},
		{
			name: 'custom',
			summary: 'Styleable tracks and thumbs',
			detail:
				'Native bars are hidden and DalaScroll draws a track and thumb per axis. The track exposes ARIA scrollbar semantics, and the thumb supports pointer dragging and keyboard control.'
		},
		{
			name: 'none',
			summary: 'No visible bars',
			detail:
				'Scrollbars are hidden while wheel, touch, trackpad, and keyboard scrolling remain available. Use it when your own controls fully drive the scroll position.'
		}
	];

	const shortcuts = [
		{ keys: 'ArrowUp / ArrowDown', action: 'Move by step on the vertical axis.' },
		{ keys: 'ArrowLeft / ArrowRight', action: 'Move on the horizontal axis, following direction.' },
		{ keys: 'PageUp / PageDown', action: 'Move by 90% of the viewport.' },
		{ keys: 'Home / End', action: 'Jump to the start or end edge.' }
	];

	const props = [
		{
			name: 'children',
			type: 'Snippet',
			fallback: 'none',
			description: 'Content inside the scroll viewport.'
		},
		{
			name: 'orientation',
			type: "'vertical' | 'horizontal' | 'both'",
			fallback: "'vertical'",
			description: 'Axes that can scroll.'
		},
		{
			name: 'scrollbars',
			type: "'native' | 'custom' | 'none'",
			fallback: "'native'",
			description: 'How scrolling is presented.'
		},
		{
			name: 'visibility',
			type: "'auto' | 'always' | 'hover' | 'scroll'",
			fallback: "'auto'",
			description: 'When custom scrollbars are visible.'
		},
		{
			name: 'scrollTop',
			type: 'number',
			fallback: 'undefined',
			description: 'Bindable vertical scroll position.'
		},
		{
			name: 'scrollLeft',
			type: 'number',
			fallback: 'undefined',
			description: 'Bindable horizontal scroll position.'
		},
		{
			name: 'metrics',
			type: 'DalaScrollMetrics',
			fallback: 'undefined',
			description: 'Bindable sizes, limits, progress, and edge state.'
		},
		{
			name: 'step',
			type: 'number',
			fallback: '40',
			description: 'Keyboard step in pixels for custom scrollbars.'
		},
		{
			name: 'minThumbSize',
			type: 'number',
			fallback: '24',
			description: 'Minimum thumb size in pixels.'
		},
		{
			name: 'scrollingTimeout',
			type: 'number',
			fallback: '800',
			description: 'Fallback delay before the scrolling state ends.'
		},
		{
			name: 'focusable',
			type: 'boolean',
			fallback: 'true',
			description: 'Adds tabindex="0" to the viewport.'
		},
		{
			name: 'viewportId',
			type: 'string',
			fallback: 'generated',
			description: 'ID used by custom scrollbars for aria-controls.'
		},
		{
			name: 'scrollbarLabels',
			type: '{ vertical?: string; horizontal?: string }',
			fallback: 'English',
			description: 'Accessible labels for custom scrollbars.'
		},
		{
			name: 'stepper',
			type: "'none' | 'arrows'",
			fallback: "'none'",
			description: 'Renders arrow buttons at the ends of each custom track.'
		},
		{
			name: 'stepperClass',
			type: 'string',
			fallback: 'none',
			description: 'Class list for each stepper button.'
		},
		{
			name: 'stepperLabels',
			type: '{ up?: string; down?: string; left?: string; right?: string }',
			fallback: 'English',
			description: 'Accessible labels for the stepper buttons.'
		},
		{
			name: 'class',
			type: 'string',
			fallback: 'none',
			description: 'Class list for the root element.'
		},
		{
			name: 'style',
			type: 'string',
			fallback: 'none',
			description: 'Inline style for the root element.'
		},
		{
			name: 'viewportClass',
			type: 'string',
			fallback: 'none',
			description: 'Class list for the viewport element.'
		},
		{
			name: 'viewportStyle',
			type: 'string',
			fallback: 'none',
			description: 'Inline style for the viewport element.'
		},
		{
			name: 'scrollbarClass',
			type: 'string',
			fallback: 'none',
			description: 'Class list for each custom scrollbar track.'
		},
		{
			name: 'thumbClass',
			type: 'string',
			fallback: 'none',
			description: 'Class list for each custom scrollbar thumb.'
		},
		{
			name: 'cornerClass',
			type: 'string',
			fallback: 'none',
			description: 'Class list for the corner between two bars.'
		},
		{
			name: 'rootProps',
			type: 'HTMLAttributes<HTMLDivElement>',
			fallback: 'none',
			description: 'Extra root attributes. class and style are excluded.'
		},
		{
			name: 'viewportProps',
			type: 'HTMLAttributes<HTMLDivElement>',
			fallback: 'none',
			description: 'Extra viewport attributes. id, class, style, and onscroll are excluded.'
		},
		{
			name: 'onscroll',
			type: '(event: Event) => void',
			fallback: 'none',
			description: 'Called after every viewport scroll event.'
		},
		{
			name: 'onscrollstart',
			type: '() => void',
			fallback: 'none',
			description: 'Called when scrolling starts, including programmatic scrolls.'
		},
		{
			name: 'onscrollend',
			type: '() => void',
			fallback: 'none',
			description: 'Called when scrolling ends, using the native scrollend event when available.'
		}
	];

	const methods = [
		{ name: 'scrollTo(options)', description: 'Calls the native scrollTo with ScrollToOptions.' },
		{ name: 'scrollTo(top, left?)', description: 'Moves to an absolute position.' },
		{ name: 'scrollBy(options)', description: 'Calls the native scrollBy with ScrollToOptions.' },
		{ name: 'scrollBy(top, left?)', description: 'Moves by a relative amount.' },
		{
			name: 'scrollToStart(axis?)',
			description: 'Moves to the start edge. Defaults to the primary axis.'
		},
		{
			name: 'scrollToEnd(axis?)',
			description: 'Moves to the end edge. Handles negative RTL positions.'
		},
		{
			name: 'getViewport()',
			description: 'Returns the viewport element, or undefined before mounting.'
		},
		{ name: 'getMetrics()', description: 'Returns the latest DalaScrollMetrics snapshot.' }
	];

	const scrollbarVariables = [
		{ name: '--dala-scroll-scrollbar-size', fallback: '0.625rem', description: 'Track thickness.' },
		{
			name: '--dala-scroll-scrollbar-inset',
			fallback: '0.125rem',
			description: 'Track inset from the viewport edge.'
		},
		{
			name: '--dala-scroll-fade-duration',
			fallback: '120ms',
			description: 'Opacity transition duration.'
		},
		{
			name: '--dala-scroll-focus-color',
			fallback: 'currentColor',
			description: 'Focus outline color.'
		},
		{
			name: '--dala-scroll-thumb-color',
			fallback: 'currentColor',
			description: 'Thumb background color.'
		},
		{
			name: '--dala-scroll-thumb-background',
			fallback: 'unset',
			description: 'Thumb background. Falls back to the color.'
		},
		{
			name: '--dala-scroll-thumb-radius',
			fallback: '999px',
			description: 'Thumb corner radius. Use 0 for a square thumb.'
		},
		{ name: '--dala-scroll-thumb-opacity', fallback: '0.35', description: 'Thumb opacity.' },
		{
			name: '--dala-scroll-thumb-opacity-hover',
			fallback: '0.55',
			description: 'Thumb opacity while hovered or dragged.'
		},
		{
			name: '--dala-scroll-stepper-size',
			fallback: '1rem',
			description: 'Size of the arrow buttons and the space reserved for them.'
		},
		{
			name: '--dala-scroll-stepper-background',
			fallback: 'transparent',
			description: 'Background of the arrow buttons.'
		},
		{
			name: '--dala-scroll-stepper-border',
			fallback: '0',
			description: 'Border shorthand of the arrow buttons.'
		},
		{
			name: '--dala-scroll-stepper-color',
			fallback: 'currentColor',
			description: 'Color of the arrow glyphs.'
		},
		{
			name: '--dala-scroll-corner-color',
			fallback: 'transparent',
			description: 'Corner background when both bars are present.'
		}
	];

	let vertical = $state<ScrollApi>();
	let horizontal = $state<ScrollApi>();
	let both = $state<ScrollApi>();

	let verticalMetrics = $state<DalaScrollMetrics>();
	let horizontalMetrics = $state<DalaScrollMetrics>();
	let bothMetrics = $state<DalaScrollMetrics>();

	let bothScrollbars = $state<DalaScrollScrollbars>('custom');
	let bothVisibility = $state<DalaScrollVisibility>('auto');
	let bothScrolling = $state(false);

	let stepApi = $state<ScrollApi>();
	let stepMetrics = $state<DalaScrollMetrics>();
	let trackVisibility = $state<DalaScrollVisibility>('always');
	const stepAmount = 72;

	let thumbRadius = $state(20);
	let thumbOpacity = $state(0.35);
	let thumbScrollbarSize = $state(10);
	let thumbColor = $state('#d4d4d4');
	let playgroundActive = $state<'radius' | 'thickness' | 'opacity' | null>(null);

	let activePreset = $state<PresetId>('dust');
	let dustColor = $state('#7de8ff');
	let dustSpeed = $state(9);
	let dustGrain = $state(52);
	let dustTrack = $state(true);
	let dustParticles = $state(true);
	let waterColor = $state('#38bdf8');
	let waterThickness = $state(14);
	let waterSquare = $state(false);

	let dustStyle = $derived(
		`--dala-scroll-dust-color: ${dustColor}; --dala-scroll-dust-speed: ${dustSpeed}s; --dala-scroll-dust-grain: ${dustGrain}px`
	);
	let waterStyle = $derived(
		`--dala-scroll-water-color: ${waterColor}; --dala-scroll-water-thickness: ${waterThickness}px`
	);
	let presetStyle = $derived(activePreset === 'dust' ? dustStyle : waterStyle);
	let presetRootClass = $derived(
		activePreset === 'dust'
			? `dala-scroll-preset-dust${dustTrack ? '' : ' dala-scroll-preset-dust--no-track'}${dustParticles ? '' : ' dala-scroll-preset-dust--no-particles'}`
			: `dala-scroll-preset-water${waterSquare ? ' dala-scroll-preset-water--square' : ''}`
	);

	let dustSnippet = $derived(`<script lang="ts">
	import { DalaScroll } from 'dala-scroll';
	import 'dala-scroll/presets/dust.css';
\x3C/script>

<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="${presetRootClass} h-64"
	style="${dustStyle}"
>
	<p>Content</p>
</DalaScroll>`);

	let waterSnippet = $derived(`<script lang="ts">
	import { DalaScroll } from 'dala-scroll';
	import 'dala-scroll/presets/water.css';
\x3C/script>

<DalaScroll
	scrollbars="custom"
	visibility="always"
	class="${presetRootClass} h-64"
	style="${waterStyle}"
>
	<p>Content</p>
</DalaScroll>`);

	let presetSnippet = $derived(activePreset === 'dust' ? dustSnippet : waterSnippet);

	function presetTabClass(active: boolean): string {
		return active
			? 'rounded-full bg-neutral-800 px-3 py-1 text-xs font-medium text-neutral-100'
			: 'rounded-full px-3 py-1 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-200';
	}

	let verticalProgress = $derived(Math.round((verticalMetrics?.progressY ?? 0) * 100));
	let horizontalProgress = $derived(Math.round((horizontalMetrics?.progressX ?? 0) * 100));
	let bothProgressY = $derived(Math.round((bothMetrics?.progressY ?? 0) * 100));
	let bothProgressX = $derived(Math.round((bothMetrics?.progressX ?? 0) * 100));

	let playgroundStyle = $derived(
		`--dala-scroll-thumb-radius: ${thumbRadius}px; --dala-scroll-thumb-opacity: ${thumbOpacity}; --dala-scroll-thumb-color: ${thumbColor}; --dala-scroll-scrollbar-size: ${thumbScrollbarSize}px`
	);

	// While a control is being moved, the preview thumb highlights with the accent color.
	let playgroundPreviewStyle = $derived.by(() => {
		if (!playgroundActive) return playgroundStyle;

		const overrides = [`--dala-scroll-thumb-background: ${playgroundActiveColor}`];
		if (playgroundActive !== 'opacity') overrides.push('--dala-scroll-thumb-opacity: 1');

		return `${playgroundStyle}; ${overrides.join('; ')}`;
	});

	let playgroundSnippet = $derived(`<DalaScroll
	scrollbars="custom"
	visibility="always"
	style="${playgroundStyle}"
>
	<p>Content</p>
</DalaScroll>`);

	const trackSnippet = `<!-- Persistent track with a styled rail -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	scrollbarClass="bg-neutral-800"
	style="--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-scrollbar-size: 0.75rem; --dala-scroll-scrollbar-inset: 0.25rem"
>
	<p>Content</p>
</DalaScroll>

<!-- Arrow buttons at the ends of the track -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	stepper="arrows"
	style="--dala-scroll-scrollbar-size: 1.25rem; --dala-scroll-stepper-size: 1.25rem; --dala-scroll-stepper-background: var(--color-neutral-700); --dala-scroll-stepper-border: 1px solid var(--color-neutral-500); --dala-scroll-stepper-color: var(--color-neutral-200)"
>
	<p>Content</p>
</DalaScroll>

<!-- Custom controls above and below the area -->
<button
	disabled={metrics?.atStartY}
	onclick={() => scroll?.scrollBy({ top: -72, behavior: 'smooth' })}
>
	Up
</button>
<DalaScroll bind:this={scroll} bind:metrics scrollbars="custom" visibility="always">
	<p>Content</p>
</DalaScroll>
<button disabled={metrics?.atEndY} onclick={() => scroll?.scrollBy({ top: 72, behavior: 'smooth' })}>
	Down
</button>`;

	function applyPreset(preset: ThumbPreset): void {
		thumbRadius = preset.radius;
		thumbOpacity = preset.opacity;
		thumbScrollbarSize = preset.size;
		thumbColor = preset.color;
	}
</script>

<svelte:head>
	<title>DalaScroll — headless scroll area for Svelte 5</title>
	<meta
		name="description"
		content="Interactive documentation for DalaScroll, a headless scroll area for Svelte 5 with bindable scroll state and styleable custom scrollbars."
	/>
</svelte:head>

<svelte:window
	onpointerup={() => (playgroundActive = null)}
	onpointercancel={() => (playgroundActive = null)}
/>

<div class="min-h-dvh bg-neutral-950 text-neutral-100 antialiased">
	<main class="mx-auto flex max-w-5xl flex-col gap-14 px-6 py-16">
		<header class="flex min-w-0 flex-col gap-5">
			<div class="flex flex-col gap-3">
				<p class="text-xs font-medium tracking-[0.2em] text-teal-400 uppercase">DalaScroll</p>
				<h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">
					A headless scroll area for Svelte 5
				</h1>
				<p class="max-w-2xl text-sm leading-relaxed text-neutral-400">
					One component, snippets for content, bindable scroll state, and optional custom
					scrollbars. Native scrolling, scroll anchoring, and keyboard support stay intact.
				</p>
			</div>

			<nav aria-label="On this page" class="flex flex-wrap gap-x-5 gap-y-2 text-xs">
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#examples">
					Examples
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#presets">
					Presets
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#thumb-styles">
					Thumb styles
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#playground">
					Playground
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#track-controls">
					Track &amp; controls
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#modes">Modes</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#keyboard">
					Keyboard
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#api">API</a>
			</nav>
		</header>
		<section id="playground" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Thumb playground</h2>
				<p class="text-sm text-neutral-400">
					Adjust the radius, thickness, opacity, and color. The preview updates live, and the thumb
					highlights in cyan while you move a control. The generated style string is ready to copy.
				</p>
			</div>

			<article
				class="grid grid-cols-1 gap-6 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
			>
				<div class="flex flex-col gap-5">
					<div class="flex flex-col gap-2">
						<span class="text-xs font-medium text-neutral-400">Presets</span>
						<div class="flex flex-wrap gap-2">
							{#each thumbPresets as preset (preset.id)}
								<button type="button" class={buttonClass} onclick={() => applyPreset(preset)}>
									{preset.label}
								</button>
							{/each}
						</div>
					</div>

					<label class="flex flex-col gap-1.5 text-xs">
						<span class="flex items-center justify-between text-neutral-400">
							<span>Corner radius</span>
							<span class="font-mono text-neutral-200">{thumbRadius}px</span>
						</span>
						<input
							type="range"
							min="0"
							max="20"
							step="1"
							bind:value={thumbRadius}
							onpointerdown={() => (playgroundActive = 'radius')}
							onkeydown={() => (playgroundActive = 'radius')}
							onkeyup={() => (playgroundActive = null)}
							class="accent-teal-400"
						/>
					</label>

					<label class="flex flex-col gap-1.5 text-xs">
						<span class="flex items-center justify-between text-neutral-400">
							<span>Track thickness</span>
							<span class="font-mono text-neutral-200">{thumbScrollbarSize}px</span>
						</span>
						<input
							type="range"
							min="6"
							max="20"
							step="1"
							bind:value={thumbScrollbarSize}
							onpointerdown={() => (playgroundActive = 'thickness')}
							onkeydown={() => (playgroundActive = 'thickness')}
							onkeyup={() => (playgroundActive = null)}
							class="accent-teal-400"
						/>
					</label>

					<label class="flex flex-col gap-1.5 text-xs">
						<span class="flex items-center justify-between text-neutral-400">
							<span>Thumb opacity</span>
							<span class="font-mono text-neutral-200">{thumbOpacity.toFixed(2)}</span>
						</span>
						<input
							type="range"
							min="0.1"
							max="1"
							step="0.05"
							bind:value={thumbOpacity}
							onpointerdown={() => (playgroundActive = 'opacity')}
							onkeydown={() => (playgroundActive = 'opacity')}
							onkeyup={() => (playgroundActive = null)}
							class="accent-teal-400"
						/>
					</label>

					<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
						<span>Thumb color</span>
						<span class="flex items-center gap-2">
							<span class="font-mono text-neutral-200">{thumbColor}</span>
							<input
								type="color"
								bind:value={thumbColor}
								class="h-8 w-12 cursor-pointer rounded-md border border-neutral-700 bg-transparent"
							/>
						</span>
					</label>
				</div>

				<div class="flex min-w-0 flex-col gap-3">
					<DalaScroll
						orientation="vertical"
						scrollbars="custom"
						visibility="always"
						scrollbarLabels={{ vertical: 'Playground example' }}
						class="h-64 border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
						style={playgroundPreviewStyle}
					>
						<ul class="flex flex-col gap-2">
							{#each rows as row (row.id)}
								<li class="rounded-lg bg-neutral-900 px-3 py-2">
									<p class="text-sm font-medium">{row.title}</p>
									<p class="text-xs text-neutral-400">{row.description}</p>
								</li>
							{/each}
						</ul>
					</DalaScroll>

					<pre
						class="min-w-0 overflow-x-auto bg-neutral-950 p-4 text-[0.7rem] leading-relaxed text-neutral-300"><code
							>{playgroundSnippet}</code
						></pre>
				</div>
			</article>
		</section>
		<section id="examples" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Live examples</h2>
				<p class="text-sm text-neutral-400">
					Every panel below is a real DalaScroll instance. Bindings update from native scroll
					events, so the percentages and metrics move while you drag, wheel, or use the keyboard.
				</p>
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<article class={cardClass}>
					<div class="flex items-start justify-between gap-4">
						<div>
							<h3 class="font-medium">Vertical</h3>
							<p class="text-xs text-neutral-400">Custom scrollbar · always visible</p>
						</div>
						<span class="rounded-full bg-neutral-800 px-2.5 py-1 text-xs text-neutral-300">
							{verticalProgress}%
						</span>
					</div>

					<DalaScroll
						bind:this={vertical}
						bind:metrics={verticalMetrics}
						orientation="vertical"
						scrollbars="custom"
						visibility="always"
						scrollbarLabels={{ vertical: 'Example row list' }}
						class="h-64 rounded-xl border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
					>
						<ul class="flex flex-col gap-2">
							{#each rows as row (row.id)}
								<li class="rounded-lg bg-neutral-900 px-3 py-2">
									<p class="text-sm font-medium">{row.title}</p>
									<p class="text-xs text-neutral-400">{row.description}</p>
								</li>
							{/each}
						</ul>
					</DalaScroll>

					<div class="flex flex-wrap gap-2">
						<button type="button" class={buttonClass} onclick={() => vertical?.scrollToStart('y')}>
							Top
						</button>
						<button type="button" class={buttonClass} onclick={() => vertical?.scrollToEnd('y')}>
							Bottom
						</button>
						<button
							type="button"
							class={buttonClass}
							onclick={() =>
								vertical?.scrollTo({ top: verticalMetrics?.maxScrollTop ?? 0, behavior: 'smooth' })}
						>
							Smooth to end
						</button>
					</div>
				</article>

				<article class={cardClass}>
					<div class="flex items-start justify-between gap-4">
						<div>
							<h3 class="font-medium">Horizontal</h3>
							<p class="text-xs text-neutral-400">Native scrollbar · OS-controlled</p>
						</div>
						<span class="rounded-full bg-neutral-800 px-2.5 py-1 text-xs text-neutral-300">
							{horizontalProgress}%
						</span>
					</div>

					<DalaScroll
						bind:this={horizontal}
						bind:metrics={horizontalMetrics}
						orientation="horizontal"
						scrollbars="native"
						class="h-48 rounded-xl border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
					>
						<div class="flex h-full snap-x gap-3">
							{#each columns as column (column.id)}
								<div
									class="flex w-40 shrink-0 snap-start flex-col justify-between rounded-lg bg-neutral-900 p-3"
								>
									<p class="text-sm font-medium">{column.title}</p>
									<p class="text-xs text-neutral-400">{column.description}</p>
									<span class="text-2xl font-semibold text-teal-400">
										{String(column.id).padStart(2, '0')}
									</span>
								</div>
							{/each}
						</div>
					</DalaScroll>

					<p class="text-xs leading-relaxed text-neutral-500">
						On platforms with non-interactive overlay bars, native bars are an indicator only. Use
						<code class="text-neutral-300">custom</code> when pointer dragging is required.
					</p>

					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							class={buttonClass}
							onclick={() => horizontal?.scrollToStart('x')}
						>
							Start
						</button>
						<button type="button" class={buttonClass} onclick={() => horizontal?.scrollToEnd('x')}>
							End
						</button>
					</div>
				</article>
			</div>

			<article class={cardClass}>
				<div class="flex flex-wrap items-start justify-between gap-4">
					<div>
						<h3 class="font-medium">Both axes</h3>
						<p class="text-xs text-neutral-400">Grid content with a customizable scrollbar pair</p>
					</div>

					<div class="flex flex-wrap items-center gap-4 text-xs">
						<span
							class="rounded-full px-2.5 py-1 {bothScrolling
								? 'bg-teal-400/15 text-teal-300'
								: 'bg-neutral-800 text-neutral-300'}"
						>
							{bothScrolling ? 'Scrolling' : 'Idle'}
						</span>

						<label class="flex items-center gap-2">
							<span class="text-neutral-400">Scrollbars</span>
							<select
								bind:value={bothScrollbars}
								class="rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1"
							>
								{#each scrollbarOptions as option (option)}
									<option value={option}>{option}</option>
								{/each}
							</select>
						</label>

						<label class="flex items-center gap-2">
							<span class="text-neutral-400">Visibility</span>
							<select
								bind:value={bothVisibility}
								disabled={bothScrollbars !== 'custom'}
								class="rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1 disabled:opacity-40"
							>
								{#each visibilityOptions as option (option)}
									<option value={option}>{option}</option>
								{/each}
							</select>
						</label>
					</div>
				</div>

				<DalaScroll
					bind:this={both}
					bind:metrics={bothMetrics}
					orientation="both"
					scrollbars={bothScrollbars}
					visibility={bothVisibility}
					scrollbarLabels={{ vertical: 'Grid rows', horizontal: 'Grid columns' }}
					onscrollstart={() => (bothScrolling = true)}
					onscrollend={() => (bothScrolling = false)}
					class="h-72 rounded-xl border border-neutral-800 bg-neutral-950"
					viewportClass="p-3"
				>
					<div class="grid w-max grid-cols-6 gap-2">
						{#each cells as cell (cell.id)}
							<div class="w-32 rounded-lg bg-neutral-900 p-3">
								<p class="text-sm font-medium">{cell.title}</p>
								<p class="text-xs text-neutral-400">{cell.description}</p>
							</div>
						{/each}
					</div>
				</DalaScroll>

				<dl class="grid grid-cols-2 gap-x-6 gap-y-3 font-mono text-xs sm:grid-cols-4">
					<div>
						<dt class="text-neutral-500">scrollTop</dt>
						<dd class="text-neutral-200">{Math.round(bothMetrics?.scrollTop ?? 0)}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">scrollLeft</dt>
						<dd class="text-neutral-200">{Math.round(bothMetrics?.scrollLeft ?? 0)}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">progressY</dt>
						<dd class="text-neutral-200">{bothMetrics?.progressY.toFixed(2) ?? '0.00'}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">progressX</dt>
						<dd class="text-neutral-200">{bothMetrics?.progressX.toFixed(2) ?? '0.00'}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">contentHeight</dt>
						<dd class="text-neutral-200">{Math.round(bothMetrics?.contentHeight ?? 0)}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">viewportWidth</dt>
						<dd class="text-neutral-200">{Math.round(bothMetrics?.viewportWidth ?? 0)}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">canScrollY</dt>
						<dd class="text-neutral-200">{bothMetrics?.canScrollY ?? false}</dd>
					</div>
					<div>
						<dt class="text-neutral-500">canScrollX</dt>
						<dd class="text-neutral-200">{bothMetrics?.canScrollX ?? false}</dd>
					</div>
				</dl>

				<div class="flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
					<p>
						Vertical <span class="text-neutral-200">{bothProgressY}%</span>
						· Horizontal <span class="text-neutral-200">{bothProgressX}%</span>
					</p>
					<div class="flex flex-wrap gap-2">
						<button type="button" class={buttonClass} onclick={() => both?.scrollToStart('y')}>
							Reset vertical
						</button>
						<button type="button" class={buttonClass} onclick={() => both?.scrollToStart('x')}>
							Reset horizontal
						</button>
						<button
							type="button"
							class={buttonClass}
							onclick={() =>
								both?.scrollTo({ top: bothMetrics?.maxScrollTop ?? 0, behavior: 'smooth' })}
						>
							Smooth to end
						</button>
					</div>
				</div>
			</article>
		</section>

		<section id="presets" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div class="flex flex-col gap-1">
					<h2 class="text-lg font-medium">Presets</h2>
					{#if activePreset === 'dust'}
						<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
							An optional granular theme with translucent glass tracks and drifting dust fragments.
							Import the stylesheet, add
							<code class="text-neutral-200">dala-scroll-preset-dust</code> to the root, and add
							<code class="text-neutral-200">dala-scroll-preset-dust--no-track</code> to hide the
							rail and keep only the thumb. Recolor the fragments with
							<code class="text-neutral-200">--dala-scroll-dust-color</code>.
						</p>
					{:else}
						<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
							A gooey water theme with a hidden track and a spring-driven thumb. Import the
							stylesheet, add <code class="text-neutral-200">dala-scroll-preset-water</code> to the
							root, and recolor the drops with
							<code class="text-neutral-200">--dala-scroll-water-color</code>.
						</p>
					{/if}
				</div>

				<div
					class="flex items-center gap-1 rounded-full border border-neutral-800 bg-neutral-900/60 p-1"
					role="group"
					aria-label="Scrollbar preset"
				>
					<button
						type="button"
						class={presetTabClass(activePreset === 'dust')}
						aria-pressed={activePreset === 'dust'}
						onclick={() => (activePreset = 'dust')}
					>
						Dust
					</button>
					<button
						type="button"
						class={presetTabClass(activePreset === 'water')}
						aria-pressed={activePreset === 'water'}
						onclick={() => (activePreset = 'water')}
					>
						Water
					</button>
				</div>
			</div>

			<article
				class="grid grid-cols-1 gap-6 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"
			>
				<div class="flex flex-col gap-5">
					{#if activePreset === 'dust'}
						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Fragment color</span>
							<span class="flex items-center gap-2">
								<span class="font-mono text-neutral-200">{dustColor}</span>
								<input
									type="color"
									bind:value={dustColor}
									class="h-8 w-12 cursor-pointer rounded-md border border-neutral-700 bg-transparent"
								/>
							</span>
						</label>

						<label class="flex flex-col gap-1.5 text-xs">
							<span class="flex items-center justify-between text-neutral-400">
								<span>Drift duration</span>
								<span class="font-mono text-neutral-200">{dustSpeed}s</span>
							</span>
							<input
								type="range"
								min="3"
								max="18"
								step="1"
								bind:value={dustSpeed}
								class="accent-teal-400"
							/>
						</label>

						<label class="flex flex-col gap-1.5 text-xs">
							<span class="flex items-center justify-between text-neutral-400">
								<span>Grain spacing</span>
								<span class="font-mono text-neutral-200">{dustGrain}px</span>
							</span>
							<input
								type="range"
								min="28"
								max="96"
								step="2"
								bind:value={dustGrain}
								class="accent-teal-400"
							/>
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Show track</span>
							<input type="checkbox" bind:checked={dustTrack} class="h-4 w-4 accent-teal-400" />
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Show particles</span>
							<input type="checkbox" bind:checked={dustParticles} class="h-4 w-4 accent-teal-400" />
						</label>
					{:else}
						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Drop color</span>
							<span class="flex items-center gap-2">
								<span class="font-mono text-neutral-200">{waterColor}</span>
								<input
									type="color"
									bind:value={waterColor}
									class="h-8 w-12 cursor-pointer rounded-md border border-neutral-700 bg-transparent"
								/>
							</span>
						</label>

						<label class="flex flex-col gap-1.5 text-xs">
							<span class="flex items-center justify-between text-neutral-400">
								<span>Thickness</span>
								<span class="font-mono text-neutral-200">{waterThickness}px</span>
							</span>
							<input
								type="range"
								min="8"
								max="20"
								step="1"
								bind:value={waterThickness}
								class="accent-teal-400"
							/>
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Square ends</span>
							<input type="checkbox" bind:checked={waterSquare} class="h-4 w-4 accent-teal-400" />
						</label>
					{/if}

					<pre
						class="min-w-0 overflow-x-auto bg-neutral-950 p-4 text-[0.7rem] leading-relaxed text-neutral-300"><code
							>{presetSnippet}</code
						></pre>
				</div>

				<div
					class="flex min-w-0 flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-950 p-4"
				>
					{#if activePreset === 'dust'}
						<p class="text-xs text-neutral-400">
							Scroll in either direction, or drag a bar. Fragments drift along each axis and glow
							stronger while hovered or dragged.
						</p>
					{:else}
						<p class="text-xs text-neutral-400">
							Scroll or drag a bar to stretch the drop and shed trailing droplets. They merge back
							into the thumb when scrolling stops.
						</p>
					{/if}

					<DalaScroll
						orientation="both"
						scrollbars="custom"
						visibility="always"
						scrollbarLabels={{ vertical: 'Preset rows', horizontal: 'Preset columns' }}
						class="{presetRootClass} h-72 rounded-xl border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
						style={presetStyle}
					>
						<div class="grid w-max grid-cols-5 gap-2">
							{#each cells as cell (cell.id)}
								<div class="w-32 rounded-lg bg-neutral-900 p-3">
									<p class="text-sm font-medium">{cell.title}</p>
									<p class="text-xs text-neutral-400">{cell.description}</p>
								</div>
							{/each}
						</div>
					</DalaScroll>
				</div>
			</article>
		</section>

		<section id="thumb-styles" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Thumb styles</h2>
				<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
					Background and radius come from CSS custom properties because the component owns those
					styles. Borders, shadows, and filters come from <code class="text-neutral-200">
						thumbClass
					</code>. The square and desktop examples show that a large pill is not the only option.
				</p>
			</div>

			<div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{#each thumbVariants as variant (variant.id)}
					<article class={cardClass}>
						<div>
							<h3 class="font-medium">{variant.title}</h3>
							<p class="font-mono text-[0.7rem] leading-relaxed text-neutral-400">
								{variant.description}
							</p>
						</div>

						<DalaScroll
							orientation="vertical"
							scrollbars="custom"
							visibility="always"
							scrollbarLabels={{ vertical: `${variant.title} example` }}
							class="h-48 rounded-xl border border-neutral-800 bg-neutral-950"
							viewportClass="p-3"
							style={variant.style}
							thumbClass={variant.thumbClass}
							scrollbarClass={variant.scrollbarClass}
						>
							<ul class="flex flex-col gap-2">
								{#each rows as row (row.id)}
									<li class="rounded-lg bg-neutral-900 px-3 py-2">
										<p class="text-sm font-medium">{row.title}</p>
										<p class="text-xs text-neutral-400">{row.description}</p>
									</li>
								{/each}
							</ul>
						</DalaScroll>
					</article>
				{/each}
			</div>

			<details class="rounded-2xl border border-neutral-800 bg-neutral-900/40">
				<summary class="cursor-pointer px-5 py-4 text-sm font-medium">
					CSS variable reference
				</summary>
				<div class="min-w-0 overflow-x-auto border-t border-neutral-800">
					<table class="w-full min-w-136 text-left text-xs">
						<thead class="text-neutral-400">
							<tr>
								<th class="px-5 py-2 font-medium">Property</th>
								<th class="px-5 py-2 font-medium">Default</th>
								<th class="px-5 py-2 font-medium">Description</th>
							</tr>
						</thead>
						<tbody>
							{#each scrollbarVariables as variable (variable.name)}
								<tr class="border-t border-neutral-800/70">
									<td class="px-5 py-2 font-mono text-neutral-200">{variable.name}</td>
									<td class="px-5 py-2 font-mono text-neutral-400">{variable.fallback}</td>
									<td class="px-5 py-2 text-neutral-400">{variable.description}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		</section>

		<section id="track-controls" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Track and controls</h2>
				<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
					The track is a regular element, so <code class="text-neutral-200">scrollbarClass</code>
					can give it a rail, border, or radius. Keep it on screen with
					<code class="text-neutral-200">visibility="always"</code>. Use
					<code class="text-neutral-200">stepper="arrows"</code> for classic arrow buttons at the ends
					of the track, or compose your own controls above and below the area.
				</p>
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<article class={cardClass}>
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div>
							<h3 class="font-medium">Styled track</h3>
							<p class="text-xs text-neutral-400">scrollbarClass · persistent rail</p>
						</div>
						<label class="flex items-center gap-2 text-xs">
							<span class="text-neutral-400">Visibility</span>
							<select
								bind:value={trackVisibility}
								class="rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1"
							>
								{#each visibilityOptions as option (option)}
									<option value={option}>{option}</option>
								{/each}
							</select>
						</label>
					</div>

					<DalaScroll
						orientation="vertical"
						scrollbars="custom"
						visibility={trackVisibility}
						scrollbarLabels={{ vertical: 'Styled track example' }}
						class="h-56 rounded-xl border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
						scrollbarClass="bg-neutral-800"
						style="--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-scrollbar-size: 0.75rem; --dala-scroll-scrollbar-inset: 0.25rem"
					>
						<ul class="flex flex-col gap-2">
							{#each rows as row (row.id)}
								<li class="rounded-lg bg-neutral-900 px-3 py-2">
									<p class="text-sm font-medium">{row.title}</p>
									<p class="text-xs text-neutral-400">{row.description}</p>
								</li>
							{/each}
						</ul>
					</DalaScroll>

					<p class="text-xs leading-relaxed text-neutral-500">
						The rail is a background on the track, while the thumb keeps its own color and radius
						from the custom properties. <code class="text-neutral-300">always</code> keeps the rail visible
						while the axis can scroll.
					</p>
				</article>

				<article class={cardClass}>
					<div>
						<h3 class="font-medium">Retro stepper</h3>
						<p class="text-xs text-neutral-400">stepper="arrows" · classic track ends</p>
					</div>

					<DalaScroll
						orientation="vertical"
						scrollbars="custom"
						visibility="always"
						stepper="arrows"
						scrollbarLabels={{ vertical: 'Retro stepper example' }}
						class="h-56 rounded-xl border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
						scrollbarClass="bg-neutral-800"
						style="--dala-scroll-scrollbar-size: 0.75rem; --dala-scroll-scrollbar-inset: 0; --dala-scroll-stepper-size: 1.25rem; --dala-scroll-stepper-background: var(--color-neutral-700); --dala-scroll-stepper-border: 1px solid var(--color-neutral-500); --dala-scroll-stepper-color: var(--color-neutral-200); --dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-thumb-opacity: 1"
					>
						<ul class="flex flex-col gap-2">
							{#each rows as row (row.id)}
								<li class="rounded-lg bg-neutral-900 px-3 py-2">
									<p class="text-sm font-medium">{row.title}</p>
									<p class="text-xs text-neutral-400">{row.description}</p>
								</li>
							{/each}
						</ul>
					</DalaScroll>

					<p class="text-xs leading-relaxed text-neutral-500">
						The component draws the arrow buttons at the ends of the track and reserves that space
						so the thumb never overlaps them.
					</p>
				</article>

				<article class={cardClass}>
					<div>
						<h3 class="font-medium">Step buttons</h3>
						<p class="text-xs text-neutral-400">scrollBy · disabled at the edges</p>
					</div>

					<div class="flex flex-col gap-2">
						<button
							type="button"
							class="flex items-center justify-center gap-2 rounded-lg border border-neutral-700 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
							aria-label="Scroll up by one step"
							disabled={stepMetrics?.atStartY ?? true}
							onclick={() => stepApi?.scrollBy({ top: -stepAmount, behavior: 'smooth' })}
						>
							<span aria-hidden="true">↑</span> Up
						</button>

						<DalaScroll
							bind:this={stepApi}
							bind:metrics={stepMetrics}
							orientation="vertical"
							scrollbars="custom"
							visibility="always"
							scrollbarLabels={{ vertical: 'Step button example' }}
							class="h-56 rounded-xl border border-neutral-800 bg-neutral-950"
							viewportClass="p-3"
							scrollbarClass="bg-neutral-800"
							style="--dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-scrollbar-size: 0.75rem; --dala-scroll-scrollbar-inset: 0.25rem"
						>
							<ul class="flex flex-col gap-2">
								{#each rows as row (row.id)}
									<li class="rounded-lg bg-neutral-900 px-3 py-2">
										<p class="text-sm font-medium">{row.title}</p>
										<p class="text-xs text-neutral-400">{row.description}</p>
									</li>
								{/each}
							</ul>
						</DalaScroll>

						<button
							type="button"
							class="flex items-center justify-center gap-2 rounded-lg border border-neutral-700 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
							aria-label="Scroll down by one step"
							disabled={stepMetrics?.atEndY ?? true}
							onclick={() => stepApi?.scrollBy({ top: stepAmount, behavior: 'smooth' })}
						>
							Down <span aria-hidden="true">↓</span>
						</button>
					</div>

					<p class="text-xs leading-relaxed text-neutral-500">
						The buttons call the instance method.
						<code class="text-neutral-300">metrics.atStartY</code> and
						<code class="text-neutral-300">metrics.atEndY</code> drive the disabled state, so the arrows
						switch off at the edges.
					</p>
				</article>
			</div>

			<details class="rounded-2xl border border-neutral-800 bg-neutral-900/40">
				<summary class="cursor-pointer px-5 py-4 text-sm font-medium">
					Track, stepper, and button code
				</summary>
				<div class="border-t border-neutral-800">
					<pre
						class="min-w-0 overflow-x-auto p-4 text-[0.7rem] leading-relaxed text-neutral-300"><code
							>{trackSnippet}</code
						></pre>
				</div>
			</details>
		</section>

		<section id="modes" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Scrollbar modes</h2>
				<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
					The <code class="text-neutral-200">scrollbars</code> prop decides who draws the bars.
					Native bars are controlled by the platform, custom bars are rendered and positioned by
					DalaScroll, and <code class="text-neutral-200">none</code> keeps the scrolling without the visuals.
				</p>
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
				{#each scrollbarModes as mode (mode.name)}
					<article class={cardClass}>
						<div class="flex items-center justify-between gap-3">
							<h3 class="font-mono text-sm text-teal-300">{mode.name}</h3>
							<span class="text-xs text-neutral-400">{mode.summary}</span>
						</div>
						<p class="text-xs leading-relaxed text-neutral-400">{mode.detail}</p>
					</article>
				{/each}
			</div>

			<p
				class="rounded-xl border border-teal-400/20 bg-teal-400/5 px-4 py-3 text-xs leading-relaxed text-teal-100/80"
			>
				Native bars can be non-interactive on systems with overlay scrollbars, which is common in
				Chromium-based browsers on Linux and Wayland. Pointer dragging needs
				<code class="text-teal-200">custom</code>.
			</p>
		</section>

		<section id="keyboard" class="grid min-w-0 scroll-mt-8 grid-cols-1 gap-6 lg:grid-cols-2">
			<article class={cardClass}>
				<h2 class="text-lg font-medium">Keyboard and direction</h2>
				<p class="text-xs leading-relaxed text-neutral-400">
					The viewport is focusable by default. Custom scrollbar tracks add their own keyboard
					control, and the physical arrows follow the visual direction of the layout.
				</p>

				<div class="min-w-0 overflow-x-auto">
					<table class="w-full min-w-104 text-left text-xs">
						<thead class="text-neutral-400">
							<tr>
								<th class="py-2 pr-4 font-medium">Keys</th>
								<th class="py-2 font-medium">Action</th>
							</tr>
						</thead>
						<tbody>
							{#each shortcuts as shortcut (shortcut.keys)}
								<tr class="border-t border-neutral-800/70">
									<td class="py-2 pr-4 font-mono text-neutral-200">{shortcut.keys}</td>
									<td class="py-2 text-neutral-400">{shortcut.action}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				<p class="text-xs leading-relaxed text-neutral-400">
					In RTL, <code class="text-neutral-200">ArrowLeft</code> advances toward the end and
					<code class="text-neutral-200">PageDown</code> does the same. Home and End always jump to the
					start and end edges.
				</p>
			</article>

			<article class={cardClass}>
				<h2 class="text-lg font-medium">Right-to-left and events</h2>
				<p class="text-xs leading-relaxed text-neutral-400">
					DalaScroll reads the computed direction of the viewport.
					<code class="text-neutral-200">scrollLeft</code> keeps the browser's native value, which
					is negative in RTL, while <code class="text-neutral-200">progressX</code> stays direction-neutral
					from 0 at the start to 1 at the end. Pointer drags and track clicks respect the same direction.
				</p>
				<p class="text-xs leading-relaxed text-neutral-400">
					<code class="text-neutral-200">onscroll</code> fires after every viewport scroll.
					<code class="text-neutral-200">onscrollstart</code> and
					<code class="text-neutral-200">onscrollend</code> bracket the scrolling state. The end
					event uses the native <code class="text-neutral-200">scrollend</code> event when available
					and falls back to <code class="text-neutral-200">scrollingTimeout</code>.
				</p>
				<p class="text-xs leading-relaxed text-neutral-400">
					<code class="text-neutral-200">scrollTo</code> and
					<code class="text-neutral-200">scrollBy</code> forward
					<code class="text-neutral-200">behavior: 'smooth'</code> to the browser. Position bindings and
					metrics keep updating during the animation. The smooth button above uses this path.
				</p>
			</article>
		</section>

		<section id="accessibility" class="flex min-w-0 scroll-mt-8 flex-col gap-4">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Accessibility</h2>
				<p class="text-sm text-neutral-400">
					Scrolling stays native, and the custom layer adds semantics instead of replacing them.
				</p>
			</div>

			<ul class="grid grid-cols-1 gap-3 text-xs leading-relaxed text-neutral-400 sm:grid-cols-2">
				<li class="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">Focus.</strong> The viewport draws an inset focus ring so
					the root's <code class="text-neutral-300">overflow: hidden</code> cannot clip it. Set
					<code class="text-neutral-300">focusable={false}</code> only when another control reaches the
					content.
				</li>
				<li class="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">Scrollbar semantics.</strong> Tracks use
					<code class="text-neutral-300">role="scrollbar"</code>, expose the value through ARIA, and
					become <code class="text-neutral-300">aria-disabled</code> with no tab stop when an axis cannot
					scroll.
				</li>
				<li class="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">Names.</strong> Thumbs are decorative and
					<code class="text-neutral-300">aria-hidden</code>. Use
					<code class="text-neutral-300">scrollbarLabels</code> for the bars and
					<code class="text-neutral-300">viewportProps</code> to name the scroll region.
				</li>
				<li class="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">System preferences.</strong> Forced-colors mode replaces
					the thumb with <code class="text-neutral-300">ButtonText</code>, and reduced-motion
					preferences disable the opacity fade.
				</li>
			</ul>
		</section>

		<section id="api" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">API reference</h2>
				<p class="text-sm text-neutral-400">
					Bind the instance to call methods, and read state from the bindable metrics snapshot.
				</p>
			</div>

			<article class={cardClass}>
				<h3 class="font-medium">Methods</h3>
				<div class="min-w-0 overflow-x-auto">
					<table class="w-full min-w-120 text-left text-xs">
						<thead class="text-neutral-400">
							<tr>
								<th class="py-2 pr-4 font-medium">Method</th>
								<th class="py-2 font-medium">Description</th>
							</tr>
						</thead>
						<tbody>
							{#each methods as method (method.name)}
								<tr class="border-t border-neutral-800/70">
									<td class="py-2 pr-4 font-mono whitespace-nowrap text-neutral-200">
										{method.name}
									</td>
									<td class="py-2 text-neutral-400">{method.description}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</article>

			<details class="rounded-2xl border border-neutral-800 bg-neutral-900/40">
				<summary class="cursor-pointer px-5 py-4 text-sm font-medium">Full props reference</summary>
				<div class="min-w-0 overflow-x-auto border-t border-neutral-800">
					<table class="w-full min-w-3xl text-left text-xs">
						<thead class="text-neutral-400">
							<tr>
								<th class="px-5 py-2 font-medium">Prop</th>
								<th class="px-5 py-2 font-medium">Type</th>
								<th class="px-5 py-2 font-medium">Default</th>
								<th class="px-5 py-2 font-medium">Description</th>
							</tr>
						</thead>
						<tbody>
							{#each props as prop (prop.name)}
								<tr class="border-t border-neutral-800/70">
									<td class="px-5 py-2 font-mono whitespace-nowrap text-neutral-200">
										{prop.name}
									</td>
									<td class="px-5 py-2 font-mono text-neutral-400">{prop.type}</td>
									<td class="px-5 py-2 font-mono text-neutral-400">{prop.fallback}</td>
									<td class="px-5 py-2 text-neutral-400">{prop.description}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		</section>

		<section class="min-w-0 rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
			<h2 class="font-medium">Usage</h2>
			<pre
				class="mt-3 min-w-0 overflow-x-auto rounded-xl bg-neutral-950 p-4 text-xs leading-relaxed text-neutral-300"><code
					>{`<script lang="ts">
	import { DalaScroll } from 'dala-scroll';

	let metrics = $state<DalaScrollMetrics>();
\x3C/script>

<DalaScroll
	orientation="both"
	scrollbars="custom"
	visibility="auto"
	bind:metrics
	class="h-72"
>
	<p>Any snippet content</p>
</DalaScroll>`}</code
				></pre>
		</section>
	</main>
</div>
