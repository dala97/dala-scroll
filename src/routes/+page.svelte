<script lang="ts">
	import { DalaScrollDust } from '#lib/presets/dust/index.js';
	import { DalaScrollSpider } from '#lib/presets/spider/index.js';
	import { DalaScrollWater } from '#lib/presets/water/index.js';
	import { onDestroy } from 'svelte';
	import {
		DalaScroll,
		type DalaScrollAxis,
		type DalaScrollMetrics,
		type DalaScrollScrollbars,
		type DalaScrollVisibility,
		type DalaScrollWheelAxis
	} from '#lib';

	type PresetId = 'dust' | 'water' | 'spider';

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

	type ThumbPreset = {
		id: string;
		label: string;
		radius: number;
		opacity: number;
		size: number;
		color: string;
	};

	type CodeToken = {
		text: string;
		active?: boolean;
	};

	type PlaygroundControl = 'radius' | 'thickness' | 'opacity' | 'color' | 'preset';
	type PresetControl =
		'color' | 'speed' | 'grain' | 'track' | 'particles' | 'thickness' | 'square' | 'side';
	type ActiveHighlightScope = 'playground' | 'preset';

	const codeNewline = '\n';

	const cardClass = 'flex min-w-0 flex-col gap-4 border border-neutral-800 bg-neutral-900/60 p-5';
	const buttonClass =
		'border border-neutral-700 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-neutral-800';
	const playgroundActiveColor = '#22d3ee';

	const rows: DemoItem[] = Array.from({ length: 24 }, (_, index) => ({
		id: index + 1,
		title: `Row ${String(index + 1).padStart(2, '0')}`,
		description: 'Item.'
	}));

	const columns: DemoItem[] = Array.from({ length: 12 }, (_, index) => ({
		id: index + 1,
		title: `Column ${index + 1}`,
		description: 'Horizontal content stays in a single row.'
	}));

	const cells: DemoItem[] = Array.from({ length: 60 }, (_, index) => ({
		id: index + 1,
		title: `Cell ${index + 1}`,
		description: 'Item.'
	}));

	const scrollbarOptions: DalaScrollScrollbars[] = ['native', 'custom', 'none'];
	const visibilityOptions: DalaScrollVisibility[] = ['auto', 'always', 'hover', 'scroll'];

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
			name: 'wheelAxis',
			type: "'native' | 'auto'",
			fallback: "'native'",
			description: 'Redirects vertical wheel input to horizontal when vertical cannot scroll.'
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
			name: 'rootContent',
			type: 'Snippet',
			fallback: 'none',
			description:
				'Optional snippet rendered inside the root alongside the viewport and scrollbars.'
		},
		{
			name: 'scrollbarContent',
			type: 'Snippet<[DalaScrollScrollbarContext]>',
			fallback: 'none',
			description: 'Optional snippet rendered inside each custom scrollbar track.'
		},
		{
			name: 'thumbContent',
			type: 'Snippet<[DalaScrollScrollbarContext]>',
			fallback: 'none',
			description: 'Optional snippet rendered inside each custom scrollbar thumb.'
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

	let vertical = $state<ScrollApi>();
	let horizontal = $state<ScrollApi>();
	let both = $state<ScrollApi>();

	let verticalMetrics = $state<DalaScrollMetrics>();
	let horizontalMetrics = $state<DalaScrollMetrics>();
	let bothMetrics = $state<DalaScrollMetrics>();

	let bothScrollbars = $state<DalaScrollScrollbars>('custom');
	let bothVisibility = $state<DalaScrollVisibility>('auto');
	let verticalScrolling = $state(false);
	let horizontalScrolling = $state(false);
	let bothScrolling = $state(false);
	let horizontalWheelAxis = $state<DalaScrollWheelAxis>('auto');

	let thumbRadius = $state(20);
	let thumbOpacity = $state(0.35);
	let thumbScrollbarSize = $state(10);
	let thumbColor = $state('#d4d4d4');
	let playgroundActive = $state<PlaygroundControl | null>(null);

	let activePreset = $state<PresetId>('dust');
	let dustColor = $state('#7de8ff');
	let dustSpeed = $state(9);
	let dustGrain = $state(52);
	let dustTrack = $state(true);
	let dustParticles = $state(true);
	let waterColor = $state('#38bdf8');
	let waterThickness = $state(10);
	let waterSquare = $state(false);
	let spiderColor = $state('#e4e4e7');
	let spiderThickness = $state(24);
	let spiderSide = $state(false);
	let presetActive = $state<PresetControl | null>(null);

	// Keep changed values highlighted briefly so quick clicks remain visible.
	const activeHighlightMs = 300;
	const activeHighlightStarts: Record<ActiveHighlightScope, number> = {
		playground: 0,
		preset: 0
	};
	const activeHighlightTimers: Record<
		ActiveHighlightScope,
		ReturnType<typeof setTimeout> | undefined
	> = {
		playground: undefined,
		preset: undefined
	};

	function clearActiveHighlightTimer(scope: ActiveHighlightScope): void {
		const timer = activeHighlightTimers[scope];
		if (timer !== undefined) clearTimeout(timer);
		activeHighlightTimers[scope] = undefined;
	}

	function activatePlayground(key: PlaygroundControl): void {
		clearActiveHighlightTimer('playground');
		activeHighlightStarts.playground = performance.now();
		playgroundActive = key;
	}

	function releasePlayground(): void {
		if (!playgroundActive) return;

		clearActiveHighlightTimer('playground');
		const elapsed = performance.now() - activeHighlightStarts.playground;
		activeHighlightTimers.playground = setTimeout(
			() => {
				activeHighlightTimers.playground = undefined;
				playgroundActive = null;
			},
			Math.max(0, activeHighlightMs - elapsed)
		);
	}

	function flashPlayground(key: PlaygroundControl): void {
		activatePlayground(key);
		releasePlayground();
	}

	function activatePreset(key: PresetControl): void {
		clearActiveHighlightTimer('preset');
		activeHighlightStarts.preset = performance.now();
		presetActive = key;
	}

	function releasePreset(): void {
		if (!presetActive) return;

		clearActiveHighlightTimer('preset');
		const elapsed = performance.now() - activeHighlightStarts.preset;
		activeHighlightTimers.preset = setTimeout(
			() => {
				activeHighlightTimers.preset = undefined;
				presetActive = null;
			},
			Math.max(0, activeHighlightMs - elapsed)
		);
	}

	function flashPreset(key: PresetControl): void {
		activatePreset(key);
		releasePreset();
	}

	function clearActiveControls(): void {
		clearActiveHighlightTimer('playground');
		clearActiveHighlightTimer('preset');
		playgroundActive = null;
		presetActive = null;
	}

	function releaseActiveControls(): void {
		releasePlayground();
		releasePreset();
	}

	let dustStyle = $derived(
		`--dala-scroll-dust-color: ${dustColor}; --dala-scroll-dust-speed: ${dustSpeed}s; --dala-scroll-dust-grain: ${dustGrain}px`
	);
	let waterStyle = $derived(
		`--dala-scroll-water-color: ${waterColor}; --dala-scroll-water-thickness: ${waterThickness}px`
	);
	let spiderStyle = $derived(
		`--dala-scroll-spider-color: ${spiderColor}; --dala-scroll-spider-thickness: ${spiderThickness}px`
	);

	let presetCodeLines = $derived<CodeToken[][]>(
		activePreset === 'dust'
			? [
					[{ text: '<script lang="ts">' }],
					[{ text: "  import { DalaScrollDust } from 'dala-scroll/presets/dust';" }],
					[{ text: '\x3C/script>' }],
					[{ text: '' }],
					[{ text: '<DalaScrollDust' }],
					[{ text: '  visibility="always"' }],
					...(dustTrack ? [] : [[{ text: '  track={false}', active: presetActive === 'track' }]]),
					...(dustParticles
						? []
						: [[{ text: '  particles={false}', active: presetActive === 'particles' }]]),
					[{ text: '  class="h-64"' }],
					[{ text: '  style="' }],
					[
						{ text: '    --dala-scroll-dust-color: ' },
						{ text: dustColor, active: presetActive === 'color' },
						{ text: ';' }
					],
					[
						{ text: '    --dala-scroll-dust-speed: ' },
						{ text: `${dustSpeed}s`, active: presetActive === 'speed' },
						{ text: ';' }
					],
					[
						{ text: '    --dala-scroll-dust-grain: ' },
						{ text: `${dustGrain}px`, active: presetActive === 'grain' },
						{ text: ';' }
					],
					[{ text: '  "' }],
					[{ text: '>' }],
					[{ text: '  <p>Content</p>' }],
					[{ text: '</DalaScrollDust>' }]
				]
			: activePreset === 'water'
				? [
						[{ text: '<script lang="ts">' }],
						[{ text: "  import { DalaScrollWater } from 'dala-scroll/presets/water';" }],
						[{ text: '\x3C/script>' }],
						[{ text: '' }],
						[{ text: '<DalaScrollWater' }],
						[{ text: '  visibility="always"' }],
						...(waterSquare ? [[{ text: '  square', active: presetActive === 'square' }]] : []),
						[{ text: '  class="h-64"' }],
						[{ text: '  style="' }],
						[
							{ text: '    --dala-scroll-water-color: ' },
							{ text: waterColor, active: presetActive === 'color' },
							{ text: ';' }
						],
						[
							{ text: '    --dala-scroll-water-thickness: ' },
							{ text: `${waterThickness}px`, active: presetActive === 'thickness' },
							{ text: ';' }
						],
						[{ text: '  "' }],
						[{ text: '>' }],
						[{ text: '  <p>Content</p>' }],
						[{ text: '</DalaScrollWater>' }]
					]
				: [
						[{ text: '<script lang="ts">' }],
						[{ text: "  import { DalaScrollSpider } from 'dala-scroll/presets/spider';" }],
						[{ text: '\x3C/script>' }],
						[{ text: '' }],
						[{ text: '<DalaScrollSpider' }],
						[{ text: '  visibility="always"' }],
						...(spiderSide ? [[{ text: '  side', active: presetActive === 'side' }]] : []),
						[{ text: '  class="h-64"' }],
						[{ text: '  style="' }],
						[
							{ text: '    --dala-scroll-spider-color: ' },
							{ text: spiderColor, active: presetActive === 'color' },
							{ text: ';' }
						],
						[
							{ text: '    --dala-scroll-spider-thickness: ' },
							{ text: `${spiderThickness}px`, active: presetActive === 'thickness' },
							{ text: ';' }
						],
						[{ text: '  "' }],
						[{ text: '>' }],
						[{ text: '  <p>Content</p>' }],
						[{ text: '</DalaScrollSpider>' }]
					]
	);

	function presetTabClass(active: boolean): string {
		return active
			? 'rounded-full bg-neutral-800 px-3 py-1 text-xs font-medium text-neutral-100'
			: 'rounded-full px-3 py-1 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-200';
	}

	let verticalProgress = $derived(Math.round((verticalMetrics?.progressY ?? 0) * 100));
	let horizontalProgress = $derived(Math.round((horizontalMetrics?.progressX ?? 0) * 100));
	let bothProgressY = $derived(Math.round((bothMetrics?.progressY ?? 0) * 100));
	let bothProgressX = $derived(Math.round((bothMetrics?.progressX ?? 0) * 100));

	function progressBadgeClass(scrolling: boolean): string {
		return `rounded-full px-2.5 py-1 text-xs transition-colors ${
			scrolling ? 'bg-teal-400/15 text-teal-300' : 'bg-neutral-800 text-neutral-300'
		}`;
	}

	// Keep the active badge visible long enough to be noticed when scrollend fires immediately.
	const scrollFeedbackMs = 250;
	const scrollFeedbackStarts: Record<string, number> = {};
	const scrollFeedbackTimers: Record<string, ReturnType<typeof setTimeout> | undefined> = {};

	function clearScrollFeedbackTimer(key: string): void {
		const timer = scrollFeedbackTimers[key];
		if (timer !== undefined) clearTimeout(timer);
		scrollFeedbackTimers[key] = undefined;
	}

	function beginScrollFeedback(key: string, setScrolling: (value: boolean) => void): void {
		clearScrollFeedbackTimer(key);
		scrollFeedbackStarts[key] = performance.now();
		setScrolling(true);
	}

	function finishScrollFeedback(key: string, setScrolling: (value: boolean) => void): void {
		clearScrollFeedbackTimer(key);
		const elapsed = performance.now() - (scrollFeedbackStarts[key] ?? 0);
		const delay = Math.max(0, scrollFeedbackMs - elapsed);

		scrollFeedbackTimers[key] = setTimeout(() => {
			scrollFeedbackTimers[key] = undefined;
			setScrolling(false);
		}, delay);
	}

	onDestroy(() => {
		for (const timer of Object.values(scrollFeedbackTimers)) {
			if (timer !== undefined) clearTimeout(timer);
		}
		for (const timer of Object.values(activeHighlightTimers)) {
			if (timer !== undefined) clearTimeout(timer);
		}
	});

	let verticalProgressClass = $derived(progressBadgeClass(verticalScrolling));
	let horizontalProgressClass = $derived(progressBadgeClass(horizontalScrolling));
	let bothProgressYClass = $derived(progressBadgeClass(bothScrolling));
	let bothProgressXClass = $derived(progressBadgeClass(bothScrolling));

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

	let playgroundCodeLines = $derived<CodeToken[][]>([
		[{ text: '<DalaScroll' }],
		[{ text: '  scrollbars="custom"' }],
		[{ text: '  visibility="always"' }],
		[{ text: '  style="' }],
		[
			{ text: '    --dala-scroll-thumb-radius: ' },
			{
				text: `${thumbRadius}px`,
				active: playgroundActive === 'radius' || playgroundActive === 'preset'
			},
			{ text: ';' }
		],
		[
			{ text: '    --dala-scroll-thumb-opacity: ' },
			{
				text: thumbOpacity.toFixed(2),
				active: playgroundActive === 'opacity' || playgroundActive === 'preset'
			},
			{ text: ';' }
		],
		[
			{ text: '    --dala-scroll-thumb-color: ' },
			{
				text: thumbColor,
				active: playgroundActive === 'color' || playgroundActive === 'preset'
			},
			{ text: ';' }
		],
		[
			{ text: '    --dala-scroll-scrollbar-size: ' },
			{
				text: `${thumbScrollbarSize}px`,
				active: playgroundActive === 'thickness' || playgroundActive === 'preset'
			},
			{ text: ';' }
		],
		[{ text: '  "' }],
		[{ text: '>' }],
		[{ text: '  <p>Content</p>' }],
		[{ text: '</DalaScroll>' }]
	]);

	const stepperSnippet = `<!-- Arrow buttons at the ends of the track -->
<DalaScroll
	scrollbars="custom"
	visibility="always"
	stepper="arrows"
	style="--dala-scroll-scrollbar-size: 1.25rem; --dala-scroll-stepper-size: 1.25rem; --dala-scroll-stepper-background: var(--color-neutral-700); --dala-scroll-stepper-border: 1px solid var(--color-neutral-500); --dala-scroll-stepper-color: var(--color-neutral-200)"
>
	<p>Content</p>
</DalaScroll>`;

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
	onpointerup={releaseActiveControls}
	onpointercancel={clearActiveControls}
	onblur={clearActiveControls}
/>

{#snippet formattedCode(lines: CodeToken[][], label: string)}
	<pre
		class="formatted-code min-w-0 overflow-x-auto bg-neutral-950 p-4 text-[0.7rem] leading-relaxed text-neutral-300"
		aria-label={label}><code
			>{#each lines as line, lineIndex (lineIndex)}{#each line as token, tokenIndex (tokenIndex)}<span
						class={token.active ? 'code-value-active' : ''}>{token.text}</span
					>{/each}{#if lineIndex < lines.length - 1}{codeNewline}{/if}{/each}</code
		></pre>
{/snippet}

<div class="min-h-dvh bg-neutral-950 text-neutral-100 antialiased">
	<main class="mx-auto flex max-w-5xl flex-col gap-14 px-6 py-16">
		<header class="flex min-w-0 flex-col gap-5">
			<div class="flex flex-col gap-3">
				<p class="text-xs font-medium tracking-[0.2em] text-teal-400 uppercase">DalaScroll</p>
				<h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">
					A headless scroll area for Svelte 5
				</h1>
				<p class="max-w-2xl text-sm leading-relaxed text-neutral-400">
					A drop-in component to give your scrollbar a fresh style, with optional customizations.
					Native scrolling, scroll anchoring, and keyboard support remain intact.
				</p>
			</div>

			<nav aria-label="On this page" class="flex flex-wrap gap-x-5 gap-y-2 text-xs">
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#playground">
					Playground
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#examples">
					Examples
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#presets">
					Presets
				</a>
				<a class="text-neutral-400 transition-colors hover:text-teal-300" href="#track-controls">
					Stepper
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
				<p class="text-sm text-neutral-400">Adjust the radius, thickness, opacity, color, etc.</p>
			</div>

			<article
				class="grid grid-cols-1 gap-6 border border-neutral-800 bg-neutral-900/60 p-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
			>
				<div class="flex flex-col gap-5">
					<div class="flex flex-col gap-2">
						<span class="text-xs font-medium text-neutral-400">Rounded</span>
						<div class="flex flex-wrap gap-2">
							{#each thumbPresets as preset (preset.id)}
								<button
									type="button"
									class={buttonClass}
									onclick={() => {
										applyPreset(preset);
										flashPlayground('preset');
									}}
									onpointerdown={() => activatePlayground('preset')}
									onkeydown={() => activatePlayground('preset')}
									onkeyup={releasePlayground}
								>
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
							oninput={() => activatePlayground('radius')}
							onchange={() => flashPlayground('radius')}
							onpointerdown={() => activatePlayground('radius')}
							onkeydown={() => activatePlayground('radius')}
							onkeyup={releasePlayground}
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
							oninput={() => activatePlayground('thickness')}
							onchange={() => flashPlayground('thickness')}
							onpointerdown={() => activatePlayground('thickness')}
							onkeydown={() => activatePlayground('thickness')}
							onkeyup={releasePlayground}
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
							oninput={() => activatePlayground('opacity')}
							onchange={() => flashPlayground('opacity')}
							onpointerdown={() => activatePlayground('opacity')}
							onkeydown={() => activatePlayground('opacity')}
							onkeyup={releasePlayground}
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
								oninput={() => activatePlayground('color')}
								onchange={() => flashPlayground('color')}
								class="h-8 w-12 cursor-pointer bg-transparent"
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
								<li class="bg-neutral-900 px-3 py-2">
									<p class="text-sm font-medium">{row.title}</p>
									<p class="text-xs text-neutral-400">{row.description}</p>
								</li>
							{/each}
						</ul>
					</DalaScroll>

					{@render formattedCode(playgroundCodeLines, 'Generated DalaScroll code')}
				</div>
			</article>
		</section>
		<section id="examples" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Live examples</h2>
				<p class="text-sm text-neutral-400">Demo in vertical, horizontal, and both orientations.</p>
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_2fr]">
				<article class={cardClass}>
					<div class="flex items-start justify-between gap-4">
						<div>
							<h3 class="font-medium text-teal-400">Vertical</h3>
							<p class="text-xs text-neutral-400">Custom scrollbar · always visible</p>
						</div>
						<span class={verticalProgressClass}>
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
						onscrollstart={() =>
							beginScrollFeedback('vertical', (value) => (verticalScrolling = value))}
						onscrollend={() =>
							finishScrollFeedback('vertical', (value) => (verticalScrolling = value))}
						class="h-64 border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
					>
						<ul class="flex flex-col gap-2">
							{#each rows as row (row.id)}
								<li class="bg-neutral-900 px-3 py-2">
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
							<h3 class="font-medium text-teal-400">Horizontal</h3>
							<p class="text-xs text-neutral-400">
								Native scrollbar · <code class="text-neutral-300">
									wheelAxis="{horizontalWheelAxis}"
								</code>
							</p>
						</div>
						<span class={horizontalProgressClass}>
							{horizontalProgress}%
						</span>
					</div>

					<DalaScroll
						bind:this={horizontal}
						bind:metrics={horizontalMetrics}
						orientation="horizontal"
						scrollbars="native"
						wheelAxis={horizontalWheelAxis}
						onscrollstart={() =>
							beginScrollFeedback('horizontal', (value) => (horizontalScrolling = value))}
						onscrollend={() =>
							finishScrollFeedback('horizontal', (value) => (horizontalScrolling = value))}
						class="h-48 border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
					>
						<div class="flex h-full snap-x gap-3">
							{#each columns as column (column.id)}
								<div
									class="flex w-40 shrink-0 snap-start flex-col justify-between bg-neutral-900 p-3"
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
						With <code class="text-neutral-300">wheelAxis="auto"</code>, vertical wheel input
						scrolls horizontally without holding <code class="text-neutral-300">Shift</code>, and
						releases at edges so the page keeps scrolling.
					</p>

					<div class="flex flex-wrap items-center gap-2">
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
						<button
							type="button"
							class={buttonClass}
							aria-pressed={horizontalWheelAxis === 'auto'}
							onclick={() =>
								(horizontalWheelAxis = horizontalWheelAxis === 'auto' ? 'native' : 'auto')}
						>
							Wheel: {horizontalWheelAxis}
						</button>
					</div>
				</article>
			</div>

			<article class={cardClass}>
				<div class="flex flex-wrap items-start justify-between gap-4">
					<div>
						<h3 class="font-medium text-teal-400">Both axes</h3>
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
								class="border border-neutral-700 bg-neutral-900 px-2 py-1"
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
								class="border border-neutral-700 bg-neutral-900 px-2 py-1 disabled:opacity-40"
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
					onscrollstart={() => beginScrollFeedback('both', (value) => (bothScrolling = value))}
					onscrollend={() => finishScrollFeedback('both', (value) => (bothScrolling = value))}
					class="h-72 border border-neutral-800 bg-neutral-950"
					viewportClass="p-3"
				>
					<div class="grid w-350 grid-cols-6 gap-2">
						{#each cells as cell (cell.id)}
							<div class="w-32 bg-neutral-900 p-3">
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
						Vertical <span class={bothProgressYClass}>{bothProgressY}%</span>
						· Horizontal <span class={bothProgressXClass}>{bothProgressX}%</span>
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
					<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
						Choose the styles of your preference.
					</p>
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
					<button
						type="button"
						class={presetTabClass(activePreset === 'spider')}
						aria-pressed={activePreset === 'spider'}
						onclick={() => (activePreset = 'spider')}
					>
						Spider
					</button>
				</div>
			</div>

			<article
				class="grid grid-cols-1 gap-6 border border-neutral-800 bg-neutral-900/60 p-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"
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
									oninput={() => activatePreset('color')}
									onchange={() => flashPreset('color')}
									class="h-8 w-12 cursor-pointer bg-transparent"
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
								oninput={() => activatePreset('speed')}
								onchange={() => flashPreset('speed')}
								onpointerdown={() => activatePreset('speed')}
								onkeydown={() => activatePreset('speed')}
								onkeyup={releasePreset}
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
								oninput={() => activatePreset('grain')}
								onchange={() => flashPreset('grain')}
								onpointerdown={() => activatePreset('grain')}
								onkeydown={() => activatePreset('grain')}
								onkeyup={releasePreset}
								class="accent-teal-400"
							/>
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Show track</span>
							<input
								type="checkbox"
								bind:checked={dustTrack}
								onchange={() => flashPreset('track')}
								onpointerdown={() => activatePreset('track')}
								onkeydown={() => activatePreset('track')}
								onkeyup={releasePreset}
								class="size-4 accent-teal-400"
							/>
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Show particles</span>
							<input
								type="checkbox"
								bind:checked={dustParticles}
								onchange={() => flashPreset('particles')}
								onpointerdown={() => activatePreset('particles')}
								onkeydown={() => activatePreset('particles')}
								onkeyup={releasePreset}
								class="size-4 accent-teal-400"
							/>
						</label>
					{:else if activePreset === 'water'}
						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Drop color</span>
							<span class="flex items-center gap-2">
								<span class="font-mono text-neutral-200">{waterColor}</span>
								<input
									type="color"
									bind:value={waterColor}
									oninput={() => activatePreset('color')}
									onchange={() => flashPreset('color')}
									class="h-8 w-12 cursor-pointer bg-transparent"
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
								oninput={() => activatePreset('thickness')}
								onchange={() => flashPreset('thickness')}
								onpointerdown={() => activatePreset('thickness')}
								onkeydown={() => activatePreset('thickness')}
								onkeyup={releasePreset}
								class="accent-teal-400"
							/>
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Square ends</span>
							<input
								type="checkbox"
								bind:checked={waterSquare}
								onchange={() => flashPreset('square')}
								onpointerdown={() => activatePreset('square')}
								onkeydown={() => activatePreset('square')}
								onkeyup={releasePreset}
								class="h-4 w-4 accent-teal-400"
							/>
						</label>
					{:else}
						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Leg color</span>
							<span class="flex items-center gap-2">
								<span class="font-mono text-neutral-200">{spiderColor}</span>
								<input
									type="color"
									bind:value={spiderColor}
									oninput={() => activatePreset('color')}
									onchange={() => flashPreset('color')}
									class="h-8 w-12 cursor-pointer bg-transparent"
								/>
							</span>
						</label>

						<label class="flex flex-col gap-1.5 text-xs">
							<span class="flex items-center justify-between text-neutral-400">
								<span>Stride span</span>
								<span class="font-mono text-neutral-200">{spiderThickness}px</span>
							</span>
							<input
								type="range"
								min="10"
								max="34"
								step="1"
								bind:value={spiderThickness}
								oninput={() => activatePreset('thickness')}
								onchange={() => flashPreset('thickness')}
								onpointerdown={() => activatePreset('thickness')}
								onkeydown={() => activatePreset('thickness')}
								onkeyup={releasePreset}
								class="accent-teal-400"
							/>
						</label>

						<label class="flex items-center justify-between gap-3 text-xs text-neutral-400">
							<span>Side view</span>
							<input
								type="checkbox"
								bind:checked={spiderSide}
								onchange={() => flashPreset('side')}
								onpointerdown={() => activatePreset('side')}
								onkeydown={() => activatePreset('side')}
								onkeyup={releasePreset}
								class="h-4 w-4 accent-teal-400"
							/>
						</label>
					{/if}

					{@render formattedCode(presetCodeLines, 'Generated preset code')}
				</div>

				<div
					class="flex min-w-0 flex-col justify-center gap-3 border border-neutral-800 bg-neutral-950 p-4"
				>
					<p class="text-xs text-neutral-400 italic">Scroll in either direction, or drag a bar.</p>

					{#if activePreset === 'dust'}
						<DalaScrollDust
							orientation="both"
							visibility="always"
							track={dustTrack}
							particles={dustParticles}
							scrollbarLabels={{ vertical: 'Preset rows', horizontal: 'Preset columns' }}
							class="h-72 border border-neutral-800 bg-neutral-950"
							viewportClass="p-3"
							style={dustStyle}
						>
							<div class="grid w-max grid-cols-5 gap-2">
								{#each cells as cell (cell.id)}
									<div class="w-32 bg-neutral-900 p-3">
										<p class="text-sm font-medium">{cell.title}</p>
										<p class="text-xs text-neutral-400">{cell.description}</p>
									</div>
								{/each}
							</div>
						</DalaScrollDust>
					{:else if activePreset === 'water'}
						<DalaScrollWater
							orientation="both"
							visibility="always"
							square={waterSquare}
							scrollbarLabels={{ vertical: 'Preset rows', horizontal: 'Preset columns' }}
							class="h-72 border border-neutral-800 bg-neutral-950"
							viewportClass="p-3"
							style={waterStyle}
						>
							<div class="grid w-max grid-cols-5 gap-2">
								{#each cells as cell (cell.id)}
									<div class="w-32 bg-neutral-900 p-3">
										<p class="text-sm font-medium">{cell.title}</p>
										<p class="text-xs text-neutral-400">{cell.description}</p>
									</div>
								{/each}
							</div>
						</DalaScrollWater>
					{:else}
						<DalaScrollSpider
							orientation="both"
							visibility="always"
							side={spiderSide}
							scrollbarLabels={{ vertical: 'Preset rows', horizontal: 'Preset columns' }}
							class="h-72 border border-neutral-800 bg-neutral-950"
							viewportClass="p-3"
							style="--dala-scroll-spider-shadow: drop-shadow(0 0 4px #47c2ff); {spiderStyle}"
						>
							<div class="grid w-max grid-cols-5 gap-2">
								{#each cells as cell (cell.id)}
									<div class="w-32 bg-neutral-900 p-3">
										<p class="text-sm font-medium">{cell.title}</p>
										<p class="text-xs text-neutral-400">{cell.description}</p>
									</div>
								{/each}
							</div>
						</DalaScrollSpider>
					{/if}
				</div>
			</article>
		</section>

		<section id="track-controls" class="flex min-w-0 scroll-mt-8 flex-col gap-6">
			<div class="flex flex-col gap-1">
				<h2 class="text-lg font-medium">Stepper</h2>
				<p class="max-w-3xl text-sm leading-relaxed text-neutral-400">
					Use stepper="arrows" for classic arrow buttons at the ends of the track.
				</p>
			</div>

			<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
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
						class="h-56 border border-neutral-800 bg-neutral-950"
						viewportClass="p-3"
						scrollbarClass="bg-neutral-800"
						style="--dala-scroll-scrollbar-size: 0.75rem; --dala-scroll-scrollbar-inset: 0; --dala-scroll-stepper-size: 1.25rem; --dala-scroll-stepper-background: var(--color-neutral-700); --dala-scroll-stepper-border: 1px solid var(--color-neutral-500); --dala-scroll-stepper-color: var(--color-neutral-200); --dala-scroll-thumb-radius: 0; --dala-scroll-thumb-color: var(--color-neutral-400); --dala-scroll-thumb-opacity: 1"
					>
						<ul class="flex flex-col gap-2">
							{#each rows as row (row.id)}
								<li class="bg-neutral-900 px-3 py-2">
									<p class="text-sm font-medium">{row.title}</p>
									<p class="text-xs text-neutral-400">{row.description}</p>
								</li>
							{/each}
						</ul>
					</DalaScroll>

					<p class="text-xs leading-relaxed text-neutral-500">Enjoy the retro essence.</p>
				</article>
			</div>

			<details class="border border-neutral-800 bg-neutral-900/40">
				<summary class="cursor-pointer px-5 py-4 text-sm font-medium">Stepper code</summary>
				<div class="border-t border-neutral-800">
					<pre
						class="min-w-0 overflow-x-auto p-4 text-[0.7rem] leading-relaxed text-neutral-300"><code
							>{stepperSnippet}</code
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
				class="border border-teal-400/20 bg-teal-400/5 px-4 py-3 text-xs leading-relaxed text-teal-100/80"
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
				<li class="border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">Focus.</strong> The viewport draws an inset focus ring so
					the root's <code class="text-neutral-300">overflow: hidden</code> cannot clip it. Set
					<code class="text-neutral-300">focusable={false}</code> only when another control reaches the
					content.
				</li>
				<li class="border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">Scrollbar semantics.</strong> Tracks use
					<code class="text-neutral-300">role="scrollbar"</code>, expose the value through ARIA, and
					become <code class="text-neutral-300">aria-disabled</code> with no tab stop when an axis cannot
					scroll.
				</li>
				<li class="border border-neutral-800 bg-neutral-900/40 p-4">
					<strong class="text-neutral-200">Names.</strong> Thumbs are decorative and
					<code class="text-neutral-300">aria-hidden</code>. Use
					<code class="text-neutral-300">scrollbarLabels</code> for the bars and
					<code class="text-neutral-300">viewportProps</code> to name the scroll region.
				</li>
				<li class="border border-neutral-800 bg-neutral-900/40 p-4">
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

			<details class="border border-neutral-800 bg-neutral-900/40">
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

		<section class="min-w-0 border border-neutral-800 bg-neutral-900/40 p-5">
			<h2 class="font-medium">Usage</h2>
			<pre
				class="mt-3 min-w-0 overflow-x-auto bg-neutral-950 p-4 text-xs leading-relaxed text-neutral-300"><code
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

<style>
	.formatted-code {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.formatted-code .code-value-active {
		color: var(--color-cyan-200);
		background-color: rgb(34 211 238 / 0.12);
		border-radius: 0.125rem;
		box-shadow: 0 0 0 1px rgb(34 211 238 / 0.25);
		transition:
			color 120ms ease,
			background-color 120ms ease;
	}

	@media (prefers-reduced-motion: reduce) {
		.formatted-code .code-value-active {
			transition: none;
		}
	}
</style>
