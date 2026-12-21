<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { DalaScrollScrollbarContext } from '../../types';
	import { SpiderWalker } from './spider-walker.svelte';

	let {
		context,
		reducedMotion = false,
		side = false
	}: {
		context: DalaScrollScrollbarContext;
		reducedMotion?: boolean;
		side?: boolean;
	} = $props();

	let axis = $derived(context.axis);
	let walker = $derived.by(() => new SpiderWalker(axis, side));

	const observeTrack: Attachment<SVGSVGElement> = (element) => {
		const instance = walker;

		const measure = () => {
			const rect = element.getBoundingClientRect();
			instance.setTrackSize(rect.width, rect.height);
		};

		const observer = new ResizeObserver(measure);
		observer.observe(element);
		measure();

		return () => {
			observer.disconnect();
			instance.destroy();
		};
	};

	$effect(() => {
		const hubAlong = context.thumbOffset + context.thumbSize / 2;
		walker.setTarget(hubAlong, context.thumbSize > 0, reducedMotion);
	});
</script>

<svg
	{@attach observeTrack}
	class="dala-scroll__spider-canvas"
	data-orientation={context.axis === 'y' ? 'vertical' : 'horizontal'}
	aria-hidden="true"
	focusable="false"
>
	<g class="dala-scroll__spider-prints">
		{#each walker.footprints as footprint (footprint.id)}
			<circle
				class="dala-scroll__spider-print"
				cx={footprint.x}
				cy={footprint.y}
				r={footprint.radius}
				style={`opacity: calc(var(--_spider-print-opacity) * ${footprint.alpha.toFixed(3)})`}
			/>
		{/each}
	</g>
	<g class="dala-scroll__spider-legs">
		{#each walker.legs as leg (leg.index)}
			<path class="dala-scroll__spider-leg" data-leg={leg.index} d={leg.d} />
		{/each}
	</g>
</svg>
