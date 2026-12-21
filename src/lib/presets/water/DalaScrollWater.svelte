<script module lang="ts">
	import type { DalaScrollProps } from '../../types';

	export interface DalaScrollWaterProps extends DalaScrollProps {
		square?: boolean;
	}
</script>

<script lang="ts">
	import { Spring } from 'svelte/motion';
	import DalaScroll from '../../DalaScroll.svelte';
	import type {
		DalaScrollAxis,
		DalaScrollInstance,
		DalaScrollMetrics,
		DalaScrollScrollbarContext
	} from '../../types';
	import { createReducedMotion } from '../shared/reduced-motion.svelte';

	type WaterMotion = {
		stretch: Spring<number>;
		drops: Spring<number>[];
		sample: { time: number; position: number } | null;
		resetTimer: ReturnType<typeof setTimeout> | undefined;
	};

	let {
		children,
		orientation = 'vertical',
		scrollbars = 'custom',
		square = false,
		scrollTop = $bindable(),
		scrollLeft = $bindable(),
		metrics = $bindable(),
		class: className,
		style,
		rootContent,
		thumbContent,
		onscroll,
		...restProps
	}: DalaScrollWaterProps = $props();

	const autoId = $props.id();
	const filterId = `dala-scroll-water-filter-${autoId}`;
	const reducedMotion = createReducedMotion();

	let core: DalaScrollInstance | undefined;

	let vertical = $derived(orientation !== 'horizontal');
	let horizontal = $derived(orientation !== 'vertical');
	let customScrollbars = $derived(scrollbars === 'custom');
	let isSquare = $derived(
		square || (className ?? '').split(/\s+/).includes('dala-scroll-preset-water--square')
	);
	let resolvedClass = $derived(
		[
			'dala-scroll-preset-water',
			isSquare ? 'dala-scroll-preset-water--square' : '',
			className ?? ''
		]
			.filter(Boolean)
			.join(' ')
	);
	let resolvedStyle = $derived(
		style
			? `--dala-scroll-water-filter: url(#${filterId}); ${style}`
			: `--dala-scroll-water-filter: url(#${filterId})`
	);

	function createWaterMotion(): WaterMotion {
		return {
			stretch: new Spring(1, { stiffness: 0.3, damping: 0.58, precision: 0.001 }),
			drops: [
				new Spring(0, { stiffness: 0.24, damping: 0.58, precision: 0.001 }),
				new Spring(0, { stiffness: 0.15, damping: 0.5, precision: 0.001 }),
				new Spring(0, { stiffness: 0.09, damping: 0.42, precision: 0.001 })
			],
			sample: null,
			resetTimer: undefined
		};
	}

	const waterVertical = createWaterMotion();
	const waterHorizontal = createWaterMotion();

	function clamp(value: number, min: number, max: number): number {
		return Math.min(Math.max(value, min), max);
	}

	function clearWaterMotion(motion: WaterMotion): void {
		if (motion.resetTimer !== undefined) {
			clearTimeout(motion.resetTimer);
			motion.resetTimer = undefined;
		}
		motion.sample = null;
	}

	function resetWaterMotion(motion: WaterMotion, instant = false): void {
		clearWaterMotion(motion);

		if (instant) {
			void motion.stretch.set(1, { instant: true });
			for (const drop of motion.drops) void drop.set(0, { instant: true });
			return;
		}

		motion.stretch.target = 1;
		for (const drop of motion.drops) drop.target = 0;
	}

	function updateWaterMotion(
		motion: WaterMotion,
		position: number,
		now: number,
		thumbSize: number
	): void {
		if (reducedMotion.current) return;

		const previous = motion.sample;
		motion.sample = { time: now, position };

		if (previous) {
			const dt = now - previous.time;
			const delta = position - previous.position;

			if (dt >= 4 && dt < 250 && delta !== 0) {
				const rawStrength = clamp(Math.abs(delta) / dt / 1.15, 0, 1);
				const strength = Math.abs(delta) >= 2 ? Math.max(0.28, rawStrength) : rawStrength;
				const direction = Math.sign(delta);
				const tail = -direction * (0.75 + strength * 0.75);
				// Cap extra pixel stretch so long thumbs deform less proportionally than short drops.
				const maxStretch = thumbSize > 0 ? clamp(22 / thumbSize, 0.04, 0.45) : 0.45;

				motion.stretch.target = 1 + strength * maxStretch;
				for (const drop of motion.drops) drop.target = tail;
			}
		}

		if (motion.resetTimer !== undefined) clearTimeout(motion.resetTimer);
		motion.resetTimer = setTimeout(() => {
			motion.resetTimer = undefined;
			motion.sample = null;
			motion.stretch.target = 1;
			for (const drop of motion.drops) drop.target = 0;
		}, 160);
	}

	$effect(() => {
		if (!reducedMotion.current) return;

		resetWaterMotion(waterVertical, true);
		resetWaterMotion(waterHorizontal, true);
	});

	$effect(() => {
		return () => {
			clearWaterMotion(waterVertical);
			clearWaterMotion(waterHorizontal);
		};
	});

	function approximateThumbSize(axis: DalaScrollAxis): number {
		const m = core?.getMetrics();
		if (!m) return 0;

		const viewport = axis === 'y' ? m.viewportHeight : m.viewportWidth;
		const content = axis === 'y' ? m.contentHeight : m.contentWidth;
		return content > 0
			? Math.max(restProps.minThumbSize ?? 24, (viewport * viewport) / content)
			: 0;
	}

	function handleScroll(event: Event): void {
		const element = event.currentTarget as HTMLDivElement;
		const now = performance.now();

		if (vertical) {
			updateWaterMotion(waterVertical, element.scrollTop, now, approximateThumbSize('y'));
		}
		if (horizontal) {
			updateWaterMotion(waterHorizontal, element.scrollLeft, now, approximateThumbSize('x'));
		}

		onscroll?.(event);
	}

	export function getViewport(): HTMLDivElement | undefined {
		return core?.getViewport();
	}

	export function getMetrics(): DalaScrollMetrics | undefined {
		return core?.getMetrics();
	}

	export function scrollTo(options: ScrollToOptions): void;
	export function scrollTo(top: number, left?: number): void;
	export function scrollTo(optionsOrTop: ScrollToOptions | number, left?: number): void {
		if (typeof optionsOrTop === 'number') core?.scrollTo(optionsOrTop, left);
		else core?.scrollTo(optionsOrTop);
	}

	export function scrollBy(options: ScrollToOptions): void;
	export function scrollBy(top: number, left?: number): void;
	export function scrollBy(optionsOrTop: ScrollToOptions | number, left = 0): void {
		if (typeof optionsOrTop === 'number') core?.scrollBy(optionsOrTop, left);
		else core?.scrollBy(optionsOrTop);
	}

	export function scrollToStart(axis?: DalaScrollAxis): void {
		core?.scrollToStart(axis);
	}

	export function scrollToEnd(axis?: DalaScrollAxis): void {
		core?.scrollToEnd(axis);
	}
</script>

{#snippet waterRoot()}
	{#if customScrollbars}
		<svg class="dala-scroll__water-filter-defs" aria-hidden="true" focusable="false">
			<defs>
				<filter
					id={filterId}
					x="-300%"
					y="-300%"
					width="700%"
					height="700%"
					color-interpolation-filters="sRGB"
				>
					{#if isSquare}
						<feGaussianBlur in="SourceGraphic" stdDeviation="2.8" result="blur" />
						<feColorMatrix
							in="blur"
							type="matrix"
							values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 12 -6"
							result="goo"
						/>
						<feMerge>
							<feMergeNode in="goo" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					{:else}
						<feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
						<feColorMatrix
							in="blur"
							type="matrix"
							values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 9 -3"
							result="goo"
						/>
					{/if}
				</filter>
			</defs>
		</svg>
	{/if}
	{@render rootContent?.()}
{/snippet}

{#snippet waterThumb(context: DalaScrollScrollbarContext)}
	{@const motion = context.axis === 'y' ? waterVertical : waterHorizontal}
	<div class="dala-scroll__water-drop" style:--_water-stretch={motion.stretch.current}></div>
	{#each motion.drops as drop, index (index)}
		<div
			class="dala-scroll__water-droplet"
			data-droplet={index}
			style:--_water-drop-tail={drop.current}
		></div>
	{/each}
	{@render thumbContent?.(context)}
{/snippet}

<DalaScroll
	bind:this={core}
	bind:scrollTop
	bind:scrollLeft
	bind:metrics
	{...restProps}
	{orientation}
	{scrollbars}
	class={resolvedClass}
	style={resolvedStyle}
	rootContent={waterRoot}
	thumbContent={waterThumb}
	onscroll={handleScroll}
>
	{@render children?.()}
</DalaScroll>
