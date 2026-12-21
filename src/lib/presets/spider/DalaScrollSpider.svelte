<script module lang="ts">
	import type { DalaScrollProps } from '../../types';

	export interface DalaScrollSpiderProps extends DalaScrollProps {
		side?: boolean;
	}
</script>

<script lang="ts">
	import DalaScroll from '../../DalaScroll.svelte';
	import type {
		DalaScrollAxis,
		DalaScrollInstance,
		DalaScrollMetrics,
		DalaScrollScrollbarContext
	} from '../../types';
	import { createReducedMotion } from '../shared/reduced-motion.svelte';
	import SpiderTrack from './SpiderTrack.svelte';

	let {
		children,
		orientation = 'vertical',
		scrollbars = 'custom',
		side = false,
		scrollTop = $bindable(),
		scrollLeft = $bindable(),
		metrics = $bindable(),
		class: className,
		style,
		scrollbarContent,
		...restProps
	}: DalaScrollSpiderProps = $props();

	const reducedMotion = createReducedMotion();

	let core: DalaScrollInstance | undefined;

	let tokens = $derived((className ?? '').split(/\s+/).filter(Boolean));
	let isSide = $derived(side || tokens.includes('dala-scroll-preset-spider--side'));
	let resolvedClass = $derived(
		[
			...new Set([
				'dala-scroll-preset-spider',
				...(isSide ? ['dala-scroll-preset-spider--side'] : []),
				...tokens
			])
		].join(' ')
	);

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

{#snippet spiderScrollbar(context: DalaScrollScrollbarContext)}
	{#if context.canScroll}
		<SpiderTrack {context} reducedMotion={reducedMotion.current} side={isSide} />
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
	{style}
	scrollbarContent={spiderScrollbar}
>
	{@render children?.()}
</DalaScroll>
