<script module lang="ts">
	import type { DalaScrollProps } from '../../types';

	export interface DalaScrollDustProps extends DalaScrollProps {
		track?: boolean;
		particles?: boolean;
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

	type DustMote = {
		trail: Spring<number>;
		sway: Spring<number>;
	};

	type DustMotion = {
		flow: Spring<number>;
		wake: Spring<number>;
		motes: DustMote[];
		lastPosition: number | null;
		lastTime: number | null;
		resetTimer: ReturnType<typeof setTimeout> | undefined;
	};

	let {
		children,
		orientation = 'vertical',
		scrollbars = 'custom',
		track = true,
		particles = true,
		scrollTop = $bindable(),
		scrollLeft = $bindable(),
		metrics = $bindable(),
		class: className,
		style,
		thumbContent,
		scrollbarContent,
		onscroll,
		...restProps
	}: DalaScrollDustProps = $props();

	const reducedMotion = createReducedMotion();

	let core: DalaScrollInstance | undefined;

	let vertical = $derived(orientation !== 'horizontal');
	let horizontal = $derived(orientation !== 'vertical');
	let tokens = $derived((className ?? '').split(/\s+/).filter(Boolean));
	let showTrack = $derived(track && !tokens.includes('dala-scroll-preset-dust--no-track'));
	let showParticles = $derived(
		particles && !tokens.includes('dala-scroll-preset-dust--no-particles')
	);
	let resolvedClass = $derived(
		[
			'dala-scroll-preset-dust',
			!showTrack ? 'dala-scroll-preset-dust--no-track' : '',
			!showParticles ? 'dala-scroll-preset-dust--no-particles' : '',
			className ?? ''
		]
			.filter(Boolean)
			.join(' ')
	);

	function createDustMotion(): DustMotion {
		const moteConfigs: Array<[number, number]> = [
			[0.13, 0.5],
			[0.1, 0.46],
			[0.08, 0.43],
			[0.065, 0.4],
			[0.05, 0.37],
			[0.038, 0.34]
		];

		return {
			flow: new Spring(0, { stiffness: 0.055, damping: 0.44, precision: 0.0005 }),
			wake: new Spring(0, { stiffness: 0.045, damping: 0.72, precision: 0.002 }),
			motes: moteConfigs.map(([stiffness, damping]) => ({
				trail: new Spring(0, { stiffness, damping, precision: 0.001 }),
				sway: new Spring(0, {
					stiffness: stiffness * 0.9,
					damping: damping + 0.06,
					precision: 0.001
				})
			})),
			lastPosition: null,
			lastTime: null,
			resetTimer: undefined
		};
	}

	const dustVertical = createDustMotion();
	const dustHorizontal = createDustMotion();

	function clamp(value: number, min: number, max: number): number {
		return Math.min(Math.max(value, min), max);
	}

	function wrapPhase(value: number): number {
		return ((value % 1) + 1) % 1;
	}

	function clearDustMotion(motion: DustMotion): void {
		if (motion.resetTimer !== undefined) {
			clearTimeout(motion.resetTimer);
			motion.resetTimer = undefined;
		}
		motion.lastPosition = null;
		motion.lastTime = null;
	}

	function resetDustMotion(motion: DustMotion, instant = false): void {
		clearDustMotion(motion);

		if (instant) {
			void motion.flow.set(0, { instant: true });
			void motion.wake.set(0, { instant: true });
			for (const mote of motion.motes) {
				void mote.trail.set(0, { instant: true });
				void mote.sway.set(0, { instant: true });
			}
			return;
		}

		motion.wake.target = 0;
		for (const mote of motion.motes) {
			mote.trail.target = 0;
			mote.sway.target = 0;
		}
	}

	function updateDustMotion(motion: DustMotion, position: number, now: number): void {
		if (!showParticles || reducedMotion.current) return;

		const previous = motion.lastPosition ?? 0;
		const delta = position - previous;
		motion.lastPosition = position;

		if (delta !== 0) {
			const dt = Math.max(8, motion.lastTime !== null ? now - motion.lastTime : 24);
			motion.lastTime = now;

			const speed = clamp(Math.abs(delta) / dt / 0.85, 0.25, 1.4);
			const direction = Math.sign(delta);
			const trail = -direction * (0.55 + speed * 1.15);

			motion.flow.target += delta / 156;
			motion.wake.target = clamp(0.5 + speed * 0.5, 0, 1);

			for (let i = 0; i < motion.motes.length; i += 1) {
				const mote = motion.motes[i];
				const sign = i % 2 === 0 ? 1 : -1;
				mote.trail.target = trail;
				mote.sway.target = sign * speed;
			}
		}

		if (motion.resetTimer !== undefined) clearTimeout(motion.resetTimer);
		motion.resetTimer = setTimeout(() => {
			motion.resetTimer = undefined;
			motion.lastTime = null;
			motion.wake.target = 0;
			for (const mote of motion.motes) {
				mote.trail.target = 0;
				mote.sway.target = 0;
			}
		}, 140);
	}

	let motionVars = $derived(
		showParticles
			? `--_dust-scroll-y: ${wrapPhase(dustVertical.flow.current)}; --_dust-scroll-deep-y: ${wrapPhase(dustVertical.flow.current * 0.45)}; --_dust-wake-y: ${dustVertical.wake.current}; --_dust-scroll-x: ${wrapPhase(dustHorizontal.flow.current)}; --_dust-scroll-deep-x: ${wrapPhase(dustHorizontal.flow.current * 0.45)}; --_dust-wake-x: ${dustHorizontal.wake.current}`
			: ''
	);
	let resolvedStyle = $derived(
		motionVars ? (style ? `${motionVars}; ${style}` : motionVars) : style
	);

	$effect(() => {
		if (!reducedMotion.current && showParticles) return;

		resetDustMotion(dustVertical, true);
		resetDustMotion(dustHorizontal, true);
	});

	$effect(() => {
		return () => {
			clearDustMotion(dustVertical);
			clearDustMotion(dustHorizontal);
		};
	});

	function handleScroll(event: Event): void {
		const element = event.currentTarget as HTMLDivElement;

		if (showParticles) {
			const now = performance.now();
			if (vertical) updateDustMotion(dustVertical, element.scrollTop, now);
			if (horizontal) updateDustMotion(dustHorizontal, element.scrollLeft, now);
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

{#snippet dustThumb(context: DalaScrollScrollbarContext)}
	{#if showParticles}
		<div class="dala-scroll__dust-deep" aria-hidden="true"></div>
	{/if}
	{@render thumbContent?.(context)}
{/snippet}

{#snippet dustScrollbar(context: DalaScrollScrollbarContext)}
	{#if showParticles}
		{@const motion = context.axis === 'y' ? dustVertical : dustHorizontal}
		<div
			class="dala-scroll__dust-wake"
			aria-hidden="true"
			style:--dala-scroll-thumb-size={`${context.thumbSize}px`}
			style:--dala-scroll-thumb-offset={`${context.thumbOffset}px`}
		>
			{#each motion.motes as mote, index (index)}
				<div
					class="dala-scroll__dust-mote"
					data-mote={index}
					style:--_dust-mote-trail={mote.trail.current}
					style:--_dust-mote-sway={mote.sway.current}
				></div>
			{/each}
		</div>
	{/if}
	{@render scrollbarContent?.(context)}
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
	thumbContent={dustThumb}
	scrollbarContent={dustScrollbar}
	onscroll={handleScroll}
>
	{@render children?.()}
</DalaScroll>
