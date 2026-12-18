<script module lang="ts">
	export type {
		DalaScrollAxis,
		DalaScrollLabels,
		DalaScrollMetrics,
		DalaScrollOrientation,
		DalaScrollProps,
		DalaScrollScrollbars,
		DalaScrollStepper,
		DalaScrollStepperLabels,
		DalaScrollVisibility,
		DalaScrollWheelAxis
	} from './types';
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { Spring } from 'svelte/motion';
	import type { DalaScrollAxis, DalaScrollMetrics, DalaScrollProps } from './types';

	type WaterMotion = {
		stretch: Spring<number>;
		drops: Spring<number>[];
		sample: { time: number; position: number } | null;
		resetTimer: ReturnType<typeof setTimeout> | undefined;
	};

	type TrackMetrics = {
		size: number;
		start: number;
	};

	type ThumbMetrics = {
		size: number;
		offset: number;
	};

	type DragState = {
		axis: DalaScrollAxis;
		pointerId: number;
		startPointer: number;
		startScroll: number;
		trackSize: number;
		thumbSize: number;
		maxScroll: number;
	};

	let {
		children,
		orientation = 'vertical',
		scrollbars = 'native',
		visibility = 'auto',
		scrollTop = $bindable(),
		scrollLeft = $bindable(),
		metrics = $bindable(),
		step = 40,
		minThumbSize = 24,
		scrollingTimeout = 800,
		wheelAxis = 'native',
		focusable = true,
		viewportId,
		scrollbarLabels,
		stepper = 'none',
		stepperClass,
		stepperLabels,
		class: className,
		style,
		viewportClass,
		viewportStyle,
		scrollbarClass,
		thumbClass,
		cornerClass,
		rootProps,
		viewportProps,
		onscroll,
		onscrollstart,
		onscrollend
	}: DalaScrollProps = $props();

	const autoId = $props.id();

	let viewportEl: HTMLDivElement | undefined;
	let verticalTrackEl: HTMLDivElement | undefined;
	let horizontalTrackEl: HTMLDivElement | undefined;

	let isRtl = $state(false);
	let hovered = $state(false);
	let focused = $state(false);
	let scrolling = $state(false);
	let dragging = $state<DalaScrollAxis | null>(null);

	let viewportWidth = $state(0);
	let viewportHeight = $state(0);
	let contentWidth = $state(0);
	let contentHeight = $state(0);
	let currentScrollTop = $state(0);
	let currentScrollLeft = $state(0);

	let verticalTrack = $state.raw<TrackMetrics>({ size: 0, start: 0 });
	let horizontalTrack = $state.raw<TrackMetrics>({ size: 0, start: 0 });

	let measureFrame = 0;
	let scrollEndTimer: ReturnType<typeof setTimeout> | undefined;
	let drag: DragState | null = null;
	let lastMetrics: DalaScrollMetrics | undefined;

	let vertical = $derived(orientation !== 'horizontal');
	let horizontal = $derived(orientation !== 'vertical');
	let customScrollbars = $derived(scrollbars === 'custom');
	let stepperEnabled = $derived(customScrollbars && stepper === 'arrows');
	let resolvedViewportId = $derived(viewportId ?? `dala-scroll-${autoId}`);
	let waterPreset = $derived((className ?? '').split(/\s+/).includes('dala-scroll-preset-water'));
	let waterSquarePreset = $derived(
		waterPreset && (className ?? '').split(/\s+/).includes('dala-scroll-preset-water--square')
	);
	let waterFilterId = `dala-scroll-water-filter-${autoId}`;
	let reduceMotion = $state(false);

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

	$effect(() => {
		if (typeof window === 'undefined') return;

		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		const sync = () => {
			reduceMotion = query.matches;
		};

		sync();
		query.addEventListener('change', sync);

		return () => query.removeEventListener('change', sync);
	});

	$effect(() => {
		if (!reduceMotion) return;

		resetWaterMotion(waterVertical, true);
		resetWaterMotion(waterHorizontal, true);
	});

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
		if (!waterPreset || reduceMotion) return;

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

	let rawMaxScrollTop = $derived(Math.max(0, contentHeight - viewportHeight));
	let rawMaxScrollLeft = $derived(Math.max(0, contentWidth - viewportWidth));
	let maxScrollTop = $derived(vertical ? rawMaxScrollTop : 0);
	let maxScrollLeft = $derived(horizontal ? rawMaxScrollLeft : 0);
	let canScrollY = $derived(maxScrollTop > 0);
	let canScrollX = $derived(maxScrollLeft > 0);

	let progressY = $derived(maxScrollTop > 0 ? clamp(currentScrollTop / maxScrollTop, 0, 1) : 0);
	let progressX = $derived(
		maxScrollLeft > 0 ? clamp(Math.abs(currentScrollLeft) / maxScrollLeft, 0, 1) : 0
	);

	let atStartY = $derived(!canScrollY || currentScrollTop <= 0.5);
	let atEndY = $derived(!canScrollY || currentScrollTop >= maxScrollTop - 0.5);
	let atStartX = $derived(!canScrollX || Math.abs(currentScrollLeft) <= 0.5);
	let atEndX = $derived(!canScrollX || Math.abs(currentScrollLeft) >= maxScrollLeft - 0.5);

	let verticalBarVisible = $derived(isScrollbarVisible('y'));
	let horizontalBarVisible = $derived(isScrollbarVisible('x'));
	let cornerVisible = $derived(verticalBarVisible && horizontalBarVisible);

	let horizontalStartLabel = $derived(
		isRtl ? (stepperLabels?.right ?? 'Scroll right') : (stepperLabels?.left ?? 'Scroll left')
	);
	let horizontalEndLabel = $derived(
		isRtl ? (stepperLabels?.left ?? 'Scroll left') : (stepperLabels?.right ?? 'Scroll right')
	);

	let verticalThumb = $derived.by((): ThumbMetrics => {
		const track = verticalTrack;
		if (track.size <= 0 || contentHeight <= 0) return { size: 0, offset: track.start };

		const ratio = clamp(viewportHeight / contentHeight, 0, 1);
		const size = Math.min(track.size, Math.max(Math.max(0, minThumbSize), track.size * ratio));

		return {
			size,
			offset: track.start + (track.size - size) * progressY
		};
	});

	let horizontalThumb = $derived.by((): ThumbMetrics => {
		const track = horizontalTrack;
		if (track.size <= 0 || contentWidth <= 0) return { size: 0, offset: track.start };

		const ratio = clamp(viewportWidth / contentWidth, 0, 1);
		const size = Math.min(track.size, Math.max(Math.max(0, minThumbSize), track.size * ratio));
		const progress = isRtl ? 1 - progressX : progressX;

		return {
			size,
			offset: track.start + (track.size - size) * progress
		};
	});

	let resolvedRole = $derived(
		viewportProps?.role ??
			(viewportProps?.['aria-label'] || viewportProps?.['aria-labelledby'] ? 'region' : undefined)
	);

	let resolvedTabIndex = $derived(viewportProps?.tabindex ?? (focusable ? 0 : undefined));

	function clamp(value: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, value));
	}

	function isScrollbarVisible(axis: DalaScrollAxis): boolean {
		if (!customScrollbars) return false;

		const scrollable = axis === 'y' ? canScrollY : canScrollX;
		if (!scrollable) return false;
		if (visibility === 'always') return true;
		if (dragging === axis) return true;
		if (focused) return true;
		if (visibility === 'hover') return hovered;

		if (visibility === 'scroll') return scrolling;

		return hovered || scrolling;
	}

	function createMetrics(): DalaScrollMetrics {
		return {
			scrollTop: currentScrollTop,
			scrollLeft: currentScrollLeft,
			maxScrollTop,
			maxScrollLeft,
			viewportWidth,
			viewportHeight,
			contentWidth,
			contentHeight,
			progressX,
			progressY,
			atStartX,
			atEndX,
			atStartY,
			atEndY,
			canScrollX,
			canScrollY,
			rtl: isRtl
		};
	}

	function publishMetrics(): void {
		lastMetrics = createMetrics();
		metrics = lastMetrics;
	}

	function requestMeasure(): void {
		if (!viewportEl || measureFrame) return;

		measureFrame = requestAnimationFrame(() => {
			measureFrame = 0;
			measure();
		});
	}

	function measure(): void {
		const element = viewportEl;
		if (!element) return;

		const rtl = getComputedStyle(element).direction === 'rtl';
		if (rtl !== isRtl) isRtl = rtl;

		viewportWidth = element.clientWidth;
		viewportHeight = element.clientHeight;
		contentWidth = element.scrollWidth;
		contentHeight = element.scrollHeight;
		currentScrollTop = element.scrollTop;
		currentScrollLeft = element.scrollLeft;

		if (scrollTop === undefined) scrollTop = currentScrollTop;
		if (scrollLeft === undefined) scrollLeft = currentScrollLeft;

		publishMetrics();
	}

	function measureTrack(axis: DalaScrollAxis): void {
		const element = axis === 'y' ? verticalTrackEl : horizontalTrackEl;

		if (!element) {
			if (axis === 'y') verticalTrack = { size: 0, start: 0 };
			else horizontalTrack = { size: 0, start: 0 };

			return;
		}

		const computed = getComputedStyle(element);
		const start = parseFloat(axis === 'y' ? computed.paddingTop : computed.paddingLeft) || 0;
		const end = parseFloat(axis === 'y' ? computed.paddingBottom : computed.paddingRight) || 0;
		const size = Math.max(
			0,
			(axis === 'y' ? element.clientHeight : element.clientWidth) - start - end
		);

		if (axis === 'y') verticalTrack = { size, start };
		else horizontalTrack = { size, start };
	}

	function markScrolling(): void {
		const needsScrollingState =
			(customScrollbars &&
				visibility !== 'always' &&
				(visibility === 'auto' || visibility === 'scroll')) ||
			onscrollstart !== undefined ||
			onscrollend !== undefined;

		if (!needsScrollingState) return;

		if (!scrolling) {
			scrolling = true;
			onscrollstart?.();
		}

		if (scrollEndTimer !== undefined) clearTimeout(scrollEndTimer);

		scrollEndTimer = setTimeout(() => {
			scrollEndTimer = undefined;
			scrolling = false;
			onscrollend?.();
		}, scrollingTimeout);
	}

	function handleScroll(event: Event): void {
		const element = event.currentTarget as HTMLDivElement;

		// Ignore late scroll events from a viewport that has been unmounted.
		if (viewportEl !== element) return;

		const nextScrollTop = element.scrollTop;
		const nextScrollLeft = element.scrollLeft;

		if (waterPreset) {
			const now = performance.now();
			if (vertical) updateWaterMotion(waterVertical, nextScrollTop, now, verticalThumb.size);
			if (horizontal) updateWaterMotion(waterHorizontal, nextScrollLeft, now, horizontalThumb.size);
		}

		currentScrollTop = nextScrollTop;
		currentScrollLeft = nextScrollLeft;

		if (scrollTop !== currentScrollTop) scrollTop = currentScrollTop;
		if (scrollLeft !== currentScrollLeft) scrollLeft = currentScrollLeft;

		markScrolling();
		publishMetrics();
		onscroll?.(event);
	}

	function handleScrollEnd(event: Event): void {
		const element = event.currentTarget as HTMLDivElement;

		// Ignore late scrollend events from a viewport that has been unmounted.
		if (viewportEl !== element) return;

		if (scrollEndTimer !== undefined) {
			clearTimeout(scrollEndTimer);
			scrollEndTimer = undefined;
		}

		if (!scrolling) return;

		scrolling = false;
		onscrollend?.();
	}

	function setScroll(axis: DalaScrollAxis, value: number): void {
		const element = viewportEl;
		if (!element) return;

		if (axis === 'y') {
			const next = clamp(value, 0, maxScrollTop);

			currentScrollTop = next;
			if (scrollTop !== next) scrollTop = next;
			if (Math.abs(element.scrollTop - next) > 0.5) element.scrollTop = next;
		} else {
			const next = isRtl ? clamp(value, -maxScrollLeft, 0) : clamp(value, 0, maxScrollLeft);

			currentScrollLeft = next;
			if (scrollLeft !== next) scrollLeft = next;
			if (Math.abs(element.scrollLeft - next) > 0.5) element.scrollLeft = next;
		}

		markScrolling();
		publishMetrics();
	}

	function stepScroll(axis: DalaScrollAxis, direction: -1 | 1): void {
		const current = axis === 'y' ? currentScrollTop : currentScrollLeft;
		const delta = direction * step * (isRtl && axis === 'x' ? -1 : 1);

		setScroll(axis, current + delta);
	}

	function normalizeWheelDelta(delta: number, deltaMode: number, pageSize: number): number {
		if (deltaMode === 1) return delta * 16;
		if (deltaMode === 2) return delta * Math.max(pageSize, 1);
		return delta;
	}

	function hasScrollableVerticalAncestor(
		target: EventTarget | null,
		boundary: HTMLElement,
		deltaY: number
	): boolean {
		let node =
			target instanceof Element ? target : target instanceof Node ? target.parentElement : null;

		while (node && node !== boundary) {
			if (node.scrollHeight > node.clientHeight + 1) {
				const overflowY = getComputedStyle(node).overflowY;

				if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
					const canMove =
						deltaY > 0
							? node.scrollTop + node.clientHeight < node.scrollHeight - 1
							: node.scrollTop > 1;
					if (canMove) return true;
				}
			}
			node = node.parentElement;
		}

		return false;
	}

	function applyHorizontalWheelDelta(delta: number, event: WheelEvent): boolean {
		if (!canScrollX || maxScrollLeft <= 0 || delta === 0) return false;

		const signedDelta = isRtl ? -delta : delta;
		const next = isRtl
			? clamp(currentScrollLeft + signedDelta, -maxScrollLeft, 0)
			: clamp(currentScrollLeft + signedDelta, 0, maxScrollLeft);

		// Release the wheel at edges so parent scroll containers are not trapped.
		if (Math.abs(next - currentScrollLeft) <= 0.5) return false;

		event.preventDefault();
		setScroll('x', next);
		return true;
	}

	function handleViewportWheel(event: WheelEvent): void {
		if (wheelAxis !== 'auto' || canScrollY || !canScrollX) return;
		if (event.ctrlKey || event.metaKey || event.deltaX !== 0 || event.deltaY === 0) return;
		if (!viewportEl) return;

		const delta = normalizeWheelDelta(event.deltaY, event.deltaMode, viewportWidth || step);
		if (hasScrollableVerticalAncestor(event.target, viewportEl, delta)) return;

		applyHorizontalWheelDelta(delta, event);
	}

	function handleHorizontalScrollbarWheel(event: WheelEvent): void {
		if (!canScrollX || event.ctrlKey || event.metaKey) return;

		const rawDelta = event.deltaX !== 0 ? event.deltaX : event.deltaY;
		if (rawDelta === 0) return;

		const delta = normalizeWheelDelta(rawDelta, event.deltaMode, viewportWidth || step);
		applyHorizontalWheelDelta(delta, event);
	}

	function getPointerPosition(
		event: PointerEvent,
		track: HTMLDivElement,
		axis: DalaScrollAxis
	): number {
		const rect = track.getBoundingClientRect();

		return axis === 'y'
			? event.clientY - rect.top - track.clientTop
			: event.clientX - rect.left - track.clientLeft;
	}

	function handleScrollbarPointerDown(event: PointerEvent, axis: DalaScrollAxis): void {
		if (event.button !== 0) return;

		const scrollable = axis === 'y' ? canScrollY : canScrollX;
		const max = axis === 'y' ? maxScrollTop : maxScrollLeft;
		const track = axis === 'y' ? verticalTrack : horizontalTrack;
		const thumb = axis === 'y' ? verticalThumb : horizontalThumb;

		if (!scrollable || max <= 0 || track.size <= 0 || thumb.size <= 0) return;

		const element = event.currentTarget as HTMLDivElement;
		const pointer = getPointerPosition(event, element, axis);
		const onThumb =
			event.target instanceof Element && event.target.closest('[data-dala-scroll-thumb]') !== null;
		let startScroll = axis === 'y' ? currentScrollTop : currentScrollLeft;

		if (!onThumb) {
			const maxOffset = track.size - thumb.size;
			if (maxOffset <= 0) return;

			const desiredOffset = clamp(pointer - thumb.size / 2, track.start, track.start + maxOffset);
			const normalized = (desiredOffset - track.start) / maxOffset;
			const progress = isRtl && axis === 'x' ? 1 - normalized : normalized;
			const next = isRtl && axis === 'x' ? -progress * max : progress * max;

			setScroll(axis, next);
			startScroll = axis === 'y' ? currentScrollTop : currentScrollLeft;
		}

		drag = {
			axis,
			pointerId: event.pointerId,
			startPointer: pointer,
			startScroll,
			trackSize: track.size,
			thumbSize: thumb.size,
			maxScroll: max
		};
		dragging = axis;

		element.dataset.pointerFocus = 'true';
		element.focus({ preventScroll: true });
		element.setPointerCapture(event.pointerId);
		event.preventDefault();
	}

	function handleScrollbarPointerMove(event: PointerEvent, axis: DalaScrollAxis): void {
		const state = drag;
		if (!state || state.axis !== axis || state.pointerId !== event.pointerId) return;

		const maxOffset = state.trackSize - state.thumbSize;
		if (maxOffset <= 0) return;

		const element = event.currentTarget as HTMLDivElement;
		const pointer = getPointerPosition(event, element, axis);
		const delta = pointer - state.startPointer;

		setScroll(axis, state.startScroll + (delta * state.maxScroll) / maxOffset);
	}

	function handleScrollbarPointerEnd(event: PointerEvent, axis: DalaScrollAxis): void {
		const state = drag;
		if (!state || state.axis !== axis || state.pointerId !== event.pointerId) return;

		const element = event.currentTarget as HTMLDivElement;
		if (element.hasPointerCapture(event.pointerId)) {
			element.releasePointerCapture(event.pointerId);
		}

		drag = null;
		dragging = null;
	}

	function handleScrollbarLostPointerCapture(event: PointerEvent, axis: DalaScrollAxis): void {
		const state = drag;
		if (!state || state.axis !== axis || state.pointerId !== event.pointerId) return;

		drag = null;
		dragging = null;
	}

	function handleScrollbarBlur(event: FocusEvent): void {
		const element = event.currentTarget as HTMLDivElement;
		if (element.dataset.pointerFocus) delete element.dataset.pointerFocus;
	}

	function handleScrollbarKeydown(event: KeyboardEvent, axis: DalaScrollAxis): void {
		const element = event.currentTarget as HTMLDivElement;
		if (element.dataset.pointerFocus) delete element.dataset.pointerFocus;

		const max = axis === 'y' ? maxScrollTop : maxScrollLeft;
		if (max <= 0) return;

		const current = axis === 'y' ? currentScrollTop : currentScrollLeft;
		const page = (axis === 'y' ? viewportHeight : viewportWidth) * 0.9;
		let next: number | undefined;

		switch (event.key) {
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = isRtl && axis === 'x' ? -max : max;
				break;
			case 'ArrowUp':
				if (axis === 'y') next = current - step;
				break;
			case 'ArrowDown':
				if (axis === 'y') next = current + step;
				break;
			case 'ArrowLeft':
				if (axis === 'x') next = current - step;
				break;
			case 'ArrowRight':
				if (axis === 'x') next = current + step;
				break;
			case 'PageUp':
				next = axis === 'y' ? current - page : isRtl ? current + page : current - page;
				break;
			case 'PageDown':
				next = axis === 'y' ? current + page : isRtl ? current - page : current + page;
				break;
			default:
				return;
		}

		if (next === undefined) return;

		event.preventDefault();
		setScroll(axis, next);
	}

	function handlePointerEnter(event: PointerEvent): void {
		if (event.pointerType === 'mouse' || event.pointerType === 'pen') hovered = true;
	}

	function handlePointerLeave(): void {
		hovered = false;
	}

	function handleFocusIn(): void {
		focused = true;
	}

	function handleFocusOut(event: FocusEvent): void {
		const root = event.currentTarget as HTMLElement;
		const next = event.relatedTarget as Node | null;

		if (!next || !root.contains(next)) focused = false;
	}

	function trackAttachment(axis: DalaScrollAxis): Attachment<HTMLDivElement> {
		return (element) => {
			let active = true;

			if (axis === 'y') verticalTrackEl = element;
			else horizontalTrackEl = element;

			const observer = new ResizeObserver(() => {
				if (active) measureTrack(axis);
			});
			observer.observe(element);

			if (axis === 'x') {
				element.addEventListener('wheel', handleHorizontalScrollbarWheel, { passive: false });
			}

			return () => {
				active = false;
				observer.disconnect();

				if (axis === 'x') {
					element.removeEventListener('wheel', handleHorizontalScrollbarWheel);
				}

				if (axis === 'y') {
					if (verticalTrackEl === element) verticalTrackEl = undefined;
				} else if (horizontalTrackEl === element) {
					horizontalTrackEl = undefined;
				}
			};
		};
	}

	const viewportAttachment: Attachment<HTMLDivElement> = (element) => {
		viewportEl = element;
		element.addEventListener('wheel', handleViewportWheel, { passive: false });

		const resizeObserver = new ResizeObserver(() => requestMeasure());
		// Plain Set is intentional: this collection drives observers, not rendering.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const observedChildren = new Set<Element>();

		function syncObservedChildren(): void {
			// Snapshot direct children for diffing.
			const children = new Set(element.children);

			for (const child of observedChildren) {
				if (!children.has(child)) {
					resizeObserver.unobserve(child);
					observedChildren.delete(child);
				}
			}

			for (const child of children) {
				if (!observedChildren.has(child)) {
					resizeObserver.observe(child);
					observedChildren.add(child);
				}
			}
		}

		const mutationObserver = new MutationObserver(() => {
			syncObservedChildren();
			requestMeasure();
		});

		resizeObserver.observe(element);
		syncObservedChildren();
		mutationObserver.observe(element, {
			childList: true,
			subtree: true,
			characterData: true
		});

		$effect(() => {
			const top = scrollTop;
			const left = scrollLeft;
			const maxY = maxScrollTop;
			const maxX = maxScrollLeft;
			const verticalEnabled = orientation !== 'horizontal';
			const horizontalEnabled = orientation !== 'vertical';
			const rtl = isRtl;

			if (verticalEnabled) {
				if (top !== undefined && (maxY > 0 || top === 0)) {
					const next = clamp(top, 0, maxY);
					if (Math.abs(element.scrollTop - next) > 0.5) element.scrollTop = next;
				}
			} else if (element.scrollTop !== 0) {
				element.scrollTop = 0;
			}

			if (horizontalEnabled) {
				if (left !== undefined && (maxX > 0 || left === 0)) {
					const next = rtl ? clamp(left, -maxX, 0) : clamp(left, 0, maxX);
					if (Math.abs(element.scrollLeft - next) > 0.5) element.scrollLeft = next;
				}
			} else if (element.scrollLeft !== 0) {
				element.scrollLeft = 0;
			}
		});

		$effect(() => {
			void orientation;
			void scrollbars;
			requestMeasure();
		});

		requestMeasure();

		return () => {
			element.removeEventListener('wheel', handleViewportWheel);
			resizeObserver.disconnect();
			mutationObserver.disconnect();
			observedChildren.clear();

			if (measureFrame) {
				cancelAnimationFrame(measureFrame);
				measureFrame = 0;
			}

			if (scrollEndTimer !== undefined) {
				clearTimeout(scrollEndTimer);
				scrollEndTimer = undefined;
			}

			clearWaterMotion(waterVertical);
			clearWaterMotion(waterHorizontal);

			drag = null;
			dragging = null;
			if (viewportEl === element) viewportEl = undefined;
		};
	};

	const verticalTrackAttachment = trackAttachment('y');
	const horizontalTrackAttachment = trackAttachment('x');

	export function getViewport(): HTMLDivElement | undefined {
		return viewportEl;
	}

	export function getMetrics(): DalaScrollMetrics {
		return lastMetrics ?? createMetrics();
	}

	function syncFromViewport(): void {
		const element = viewportEl;
		if (!element) return;

		currentScrollTop = element.scrollTop;
		currentScrollLeft = element.scrollLeft;
		if (scrollTop !== currentScrollTop) scrollTop = currentScrollTop;
		if (scrollLeft !== currentScrollLeft) scrollLeft = currentScrollLeft;
		publishMetrics();
	}

	export function scrollTo(options: ScrollToOptions): void;
	export function scrollTo(top: number, left?: number): void;
	export function scrollTo(optionsOrTop: ScrollToOptions | number, left?: number): void {
		const element = viewportEl;
		if (!element) return;

		const options: ScrollToOptions =
			typeof optionsOrTop === 'number' ? { top: optionsOrTop, left } : optionsOrTop;
		const top = options.top ?? currentScrollTop;
		const nextLeft = options.left ?? currentScrollLeft;

		element.scrollTo({
			...options,
			top: vertical ? top : 0,
			left: horizontal ? nextLeft : 0
		});

		if (options.behavior !== 'smooth') syncFromViewport();
	}

	export function scrollBy(options: ScrollToOptions): void;
	export function scrollBy(top: number, left?: number): void;
	export function scrollBy(optionsOrTop: ScrollToOptions | number, left = 0): void {
		const element = viewportEl;
		if (!element) return;

		const options: ScrollToOptions =
			typeof optionsOrTop === 'number' ? { top: optionsOrTop, left } : optionsOrTop;

		element.scrollBy({
			...options,
			top: vertical ? (options.top ?? 0) : 0,
			left: horizontal ? (options.left ?? 0) : 0
		});

		if (options.behavior !== 'smooth') syncFromViewport();
	}

	export function scrollToStart(axis: DalaScrollAxis = vertical ? 'y' : 'x'): void {
		setScroll(axis, 0);
	}

	export function scrollToEnd(axis: DalaScrollAxis = vertical ? 'y' : 'x'): void {
		const max = axis === 'y' ? maxScrollTop : maxScrollLeft;
		setScroll(axis, isRtl && axis === 'x' ? -max : max);
	}
</script>

<div
	{...rootProps}
	class="dala-scroll {className ?? ''}"
	{style}
	data-dala-scroll
	data-orientation={orientation}
	data-scrollbars={scrollbars}
	data-stepper={stepper}
	data-scrolling={scrolling}
	data-hovering={hovered}
	data-focus-within={focused}
	data-rtl={isRtl}
	data-can-scroll-x={canScrollX}
	data-can-scroll-y={canScrollY}
	data-at-start-x={atStartX}
	data-at-end-x={atEndX}
	data-at-start-y={atStartY}
	data-at-end-y={atEndY}
	style:--dala-scroll-progress-x={progressX}
	style:--dala-scroll-progress-y={progressY}
	style:--dala-scroll-x={`${currentScrollLeft}px`}
	style:--dala-scroll-y={`${currentScrollTop}px`}
	style:--dala-scroll-water-filter={waterPreset ? `url(#${waterFilterId})` : undefined}
	onpointerenter={handlePointerEnter}
	onpointerleave={handlePointerLeave}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (scrollable areas must be reachable with the keyboard) -->
	<div
		{@attach viewportAttachment}
		{...viewportProps}
		id={resolvedViewportId}
		role={resolvedRole}
		class="dala-scroll__viewport {viewportClass ?? ''}"
		style={viewportStyle}
		data-dala-scroll-viewport
		data-orientation={orientation}
		tabindex={resolvedTabIndex}
		onscroll={handleScroll}
		onscrollend={handleScrollEnd}
	>
		{@render children?.()}
	</div>

	{#snippet waterDrops(axis: DalaScrollAxis)}
		<div class="dala-scroll__water-drop"></div>
		{#each (axis === 'y' ? waterVertical : waterHorizontal).drops as drop, index (index)}
			<div
				class="dala-scroll__water-droplet"
				data-droplet={index}
				style:--_water-drop-tail={drop.current}
			></div>
		{/each}
	{/snippet}

	{#if customScrollbars && waterPreset}
		<svg class="dala-scroll__water-filter-defs" aria-hidden="true" focusable="false">
			<defs>
				<filter
					id={waterFilterId}
					x="-300%"
					y="-300%"
					width="700%"
					height="700%"
					color-interpolation-filters="sRGB"
				>
					{#if waterSquarePreset}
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

	{#if customScrollbars}
		{#if vertical}
			<div
				{@attach verticalTrackAttachment}
				class="dala-scroll__scrollbar dala-scroll__scrollbar--vertical {scrollbarClass ?? ''}"
				data-dala-scroll-scrollbar
				data-orientation="vertical"
				data-visible={verticalBarVisible}
				data-scrollable={canScrollY}
				data-stepper={stepperEnabled}
				data-dragging={dragging === 'y'}
				role="scrollbar"
				aria-controls={resolvedViewportId}
				aria-orientation="vertical"
				aria-disabled={!canScrollY}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(progressY * 100)}
				aria-valuetext={`${Math.round(progressY * 100)}%`}
				aria-label={scrollbarLabels?.vertical ?? 'Vertical scrollbar'}
				tabindex={canScrollY ? 0 : -1}
				onpointerdown={(event) => handleScrollbarPointerDown(event, 'y')}
				onpointermove={(event) => handleScrollbarPointerMove(event, 'y')}
				onpointerup={(event) => handleScrollbarPointerEnd(event, 'y')}
				onpointercancel={(event) => handleScrollbarPointerEnd(event, 'y')}
				onlostpointercapture={(event) => handleScrollbarLostPointerCapture(event, 'y')}
				onkeydown={(event) => handleScrollbarKeydown(event, 'y')}
				onblur={handleScrollbarBlur}
			>
				<div
					class="dala-scroll__thumb {thumbClass ?? ''}"
					data-dala-scroll-thumb
					data-orientation="vertical"
					aria-hidden="true"
					style:--dala-scroll-thumb-size={`${verticalThumb.size}px`}
					style:--dala-scroll-thumb-offset={`${verticalThumb.offset}px`}
					style:--_water-stretch={waterPreset ? waterVertical.stretch.current : undefined}
				>
					{#if waterPreset}
						{@render waterDrops('y')}
					{/if}
				</div>
			</div>
		{/if}

		{#if horizontal}
			<div
				{@attach horizontalTrackAttachment}
				class="dala-scroll__scrollbar dala-scroll__scrollbar--horizontal {scrollbarClass ?? ''}"
				data-dala-scroll-scrollbar
				data-orientation="horizontal"
				data-visible={horizontalBarVisible}
				data-scrollable={canScrollX}
				data-stepper={stepperEnabled}
				data-dragging={dragging === 'x'}
				role="scrollbar"
				aria-controls={resolvedViewportId}
				aria-orientation="horizontal"
				aria-disabled={!canScrollX}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(progressX * 100)}
				aria-valuetext={`${Math.round(progressX * 100)}%`}
				aria-label={scrollbarLabels?.horizontal ?? 'Horizontal scrollbar'}
				tabindex={canScrollX ? 0 : -1}
				onpointerdown={(event) => handleScrollbarPointerDown(event, 'x')}
				onpointermove={(event) => handleScrollbarPointerMove(event, 'x')}
				onpointerup={(event) => handleScrollbarPointerEnd(event, 'x')}
				onpointercancel={(event) => handleScrollbarPointerEnd(event, 'x')}
				onlostpointercapture={(event) => handleScrollbarLostPointerCapture(event, 'x')}
				onkeydown={(event) => handleScrollbarKeydown(event, 'x')}
				onblur={handleScrollbarBlur}
			>
				<div
					class="dala-scroll__thumb {thumbClass ?? ''}"
					data-dala-scroll-thumb
					data-orientation="horizontal"
					aria-hidden="true"
					style:--dala-scroll-thumb-size={`${horizontalThumb.size}px`}
					style:--dala-scroll-thumb-offset={`${horizontalThumb.offset}px`}
					style:--_water-stretch={waterPreset ? waterHorizontal.stretch.current : undefined}
				>
					{#if waterPreset}
						{@render waterDrops('x')}
					{/if}
				</div>
			</div>
		{/if}

		{#if vertical && horizontal}
			<div
				class="dala-scroll__corner {cornerClass ?? ''}"
				data-dala-scroll-corner
				data-visible={cornerVisible}
				aria-hidden="true"
			></div>
		{/if}

		{#if stepperEnabled}
			{#if vertical}
				<button
					type="button"
					class="dala-scroll__stepper {stepperClass ?? ''}"
					data-dala-scroll-stepper
					data-axis="y"
					data-edge="start"
					data-visible={verticalBarVisible}
					aria-label={stepperLabels?.up ?? 'Scroll up'}
					disabled={atStartY}
					onclick={() => stepScroll('y', -1)}
				></button>

				<button
					type="button"
					class="dala-scroll__stepper {stepperClass ?? ''}"
					data-dala-scroll-stepper
					data-axis="y"
					data-edge="end"
					data-visible={verticalBarVisible}
					aria-label={stepperLabels?.down ?? 'Scroll down'}
					disabled={atEndY}
					onclick={() => stepScroll('y', 1)}
				></button>
			{/if}

			{#if horizontal}
				<button
					type="button"
					class="dala-scroll__stepper {stepperClass ?? ''}"
					data-dala-scroll-stepper
					data-axis="x"
					data-edge="start"
					data-visible={horizontalBarVisible}
					aria-label={horizontalStartLabel}
					disabled={atStartX}
					onclick={() => stepScroll('x', -1)}
				></button>

				<button
					type="button"
					class="dala-scroll__stepper {stepperClass ?? ''}"
					data-dala-scroll-stepper
					data-axis="x"
					data-edge="end"
					data-visible={horizontalBarVisible}
					aria-label={horizontalEndLabel}
					disabled={atEndX}
					onclick={() => stepScroll('x', 1)}
				></button>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.dala-scroll {
		position: relative;
		overflow: hidden;
		box-sizing: border-box;
		min-width: 0;
		min-height: 0;
	}

	.dala-scroll__viewport {
		box-sizing: border-box;
		width: 100%;
		height: 100%;
	}

	.dala-scroll__viewport[data-orientation='vertical'] {
		overflow-x: hidden;
		overflow-y: auto;
	}

	.dala-scroll__viewport[data-orientation='horizontal'] {
		overflow-x: auto;
		overflow-y: hidden;
	}

	.dala-scroll__viewport[data-orientation='both'] {
		overflow: auto;
	}

	.dala-scroll__viewport:focus-visible {
		outline: 2px solid var(--dala-scroll-focus-color, currentColor);
		outline-offset: -2px;
	}

	.dala-scroll[data-scrollbars='custom'] .dala-scroll__viewport,
	.dala-scroll[data-scrollbars='none'] .dala-scroll__viewport {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}

	.dala-scroll[data-scrollbars='custom'] .dala-scroll__viewport::-webkit-scrollbar,
	.dala-scroll[data-scrollbars='none'] .dala-scroll__viewport::-webkit-scrollbar {
		display: none;
	}

	.dala-scroll__scrollbar,
	.dala-scroll__stepper {
		--_dala-scroll-size: var(--dala-scroll-scrollbar-size, 0.625rem);
		--_dala-scroll-inset: var(--dala-scroll-scrollbar-inset, 0.125rem);
		--_dala-scroll-stepper-size: var(--dala-scroll-stepper-size, 1rem);
	}

	.dala-scroll__scrollbar {
		position: absolute;
		box-sizing: border-box;
		z-index: 1;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		opacity: 0;
		pointer-events: none;
		transition: opacity var(--dala-scroll-fade-duration, 120ms) ease;
	}

	.dala-scroll__scrollbar[data-visible='true'] {
		opacity: 1;
		pointer-events: auto;
	}

	.dala-scroll__scrollbar:focus-visible {
		border-radius: var(--dala-scroll-thumb-radius, 999px);
	}

	.dala-scroll__scrollbar:focus-visible:not([data-pointer-focus='true']) {
		outline: 2px solid var(--dala-scroll-focus-color, currentColor);
		outline-offset: 2px;
	}

	.dala-scroll__scrollbar:focus-visible[data-pointer-focus='true'] {
		outline: none;
	}

	.dala-scroll__scrollbar[data-orientation='vertical'] {
		inset-block: var(--_dala-scroll-inset);
		inset-inline-end: var(--_dala-scroll-inset);
		width: var(--_dala-scroll-size);
	}

	.dala-scroll__scrollbar[data-orientation='horizontal'] {
		inset-inline: var(--_dala-scroll-inset);
		inset-block-end: var(--_dala-scroll-inset);
		height: var(--_dala-scroll-size);
	}

	.dala-scroll__scrollbar[data-stepper='true'][data-orientation='vertical'] {
		padding-block: var(--_dala-scroll-stepper-size);
	}

	.dala-scroll__scrollbar[data-stepper='true'][data-orientation='horizontal'] {
		padding-inline: var(--_dala-scroll-stepper-size);
	}

	.dala-scroll__stepper {
		position: absolute;
		z-index: 1;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		appearance: none;
		-webkit-appearance: none;
		margin: 0;
		padding: 0;
		border: var(--dala-scroll-stepper-border, 0);
		background: var(--dala-scroll-stepper-background, transparent);
		color: var(--dala-scroll-stepper-color, currentColor);
		cursor: pointer;
		opacity: 0;
		pointer-events: none;
		transition: opacity var(--dala-scroll-fade-duration, 120ms) ease;
	}

	.dala-scroll__stepper[data-visible='true'] {
		opacity: 1;
		pointer-events: auto;
	}

	.dala-scroll__stepper:disabled {
		cursor: default;
	}

	.dala-scroll__stepper:focus-visible {
		outline: 2px solid var(--dala-scroll-focus-color, currentColor);
		outline-offset: -2px;
	}

	.dala-scroll__stepper::before {
		content: '';
		width: 0.375rem;
		height: 0.375rem;
		border-top: 1.5px solid currentColor;
		border-right: 1.5px solid currentColor;
	}

	.dala-scroll__stepper[data-axis='y'][data-edge='start']::before {
		transform: rotate(-45deg);
	}

	.dala-scroll__stepper[data-axis='y'][data-edge='end']::before {
		transform: rotate(135deg);
	}

	.dala-scroll__stepper[data-axis='x'][data-edge='start']::before {
		transform: rotate(-135deg);
	}

	.dala-scroll__stepper[data-axis='x'][data-edge='end']::before {
		transform: rotate(45deg);
	}

	.dala-scroll[data-rtl='true'] .dala-scroll__stepper[data-axis='x'][data-edge='start']::before {
		transform: rotate(45deg);
	}

	.dala-scroll[data-rtl='true'] .dala-scroll__stepper[data-axis='x'][data-edge='end']::before {
		transform: rotate(-135deg);
	}

	.dala-scroll__stepper[data-axis='y'] {
		inset-inline-end: var(--_dala-scroll-inset);
		width: var(--_dala-scroll-size);
		height: var(--_dala-scroll-stepper-size);
	}

	.dala-scroll__stepper[data-axis='y'][data-edge='start'] {
		inset-block-start: var(--_dala-scroll-inset);
	}

	.dala-scroll__stepper[data-axis='y'][data-edge='end'] {
		inset-block-end: var(--_dala-scroll-inset);
	}

	.dala-scroll__stepper[data-axis='x'] {
		inset-block-end: var(--_dala-scroll-inset);
		height: var(--_dala-scroll-size);
		width: var(--_dala-scroll-stepper-size);
	}

	.dala-scroll__stepper[data-axis='x'][data-edge='start'] {
		inset-inline-start: var(--_dala-scroll-inset);
	}

	.dala-scroll__stepper[data-axis='x'][data-edge='end'] {
		inset-inline-end: var(--_dala-scroll-inset);
	}

	.dala-scroll__thumb {
		position: absolute;
		top: 0;
		left: 0;
		box-sizing: border-box;
		background: var(--dala-scroll-thumb-background, var(--dala-scroll-thumb-color, currentColor));
		border-radius: var(--dala-scroll-thumb-radius, 999px);
		opacity: var(--dala-scroll-thumb-opacity, 0.35);
		cursor: grab;
		will-change: transform;
	}

	.dala-scroll__scrollbar[data-orientation='vertical'] .dala-scroll__thumb {
		width: 100%;
		height: var(--dala-scroll-thumb-size, 0px);
		transform: translate3d(0, var(--dala-scroll-thumb-offset, 0px), 0);
	}

	.dala-scroll__scrollbar[data-orientation='horizontal'] .dala-scroll__thumb {
		width: var(--dala-scroll-thumb-size, 0px);
		height: 100%;
		transform: translate3d(var(--dala-scroll-thumb-offset, 0px), 0, 0);
	}

	.dala-scroll__scrollbar:hover .dala-scroll__thumb,
	.dala-scroll__scrollbar[data-dragging='true'] .dala-scroll__thumb {
		opacity: var(--dala-scroll-thumb-opacity-hover, 0.55);
	}

	.dala-scroll__scrollbar[data-dragging='true'] .dala-scroll__thumb {
		cursor: grabbing;
	}

	.dala-scroll__corner {
		position: absolute;
		inset-block-end: 0;
		inset-inline-end: 0;
		z-index: 1;
		width: calc(
			var(--dala-scroll-scrollbar-size, 0.625rem) + var(--dala-scroll-scrollbar-inset, 0.125rem)
		);
		height: calc(
			var(--dala-scroll-scrollbar-size, 0.625rem) + var(--dala-scroll-scrollbar-inset, 0.125rem)
		);
		background: var(--dala-scroll-corner-color, transparent);
		pointer-events: none;
		opacity: 0;
	}

	.dala-scroll__corner[data-visible='true'] {
		opacity: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.dala-scroll__scrollbar,
		.dala-scroll__stepper {
			transition: none;
		}
	}

	@media (forced-colors: active) {
		.dala-scroll .dala-scroll__scrollbar .dala-scroll__thumb {
			background: ButtonText;
			opacity: 1;
		}

		.dala-scroll__stepper {
			color: ButtonText;
		}

		.dala-scroll__scrollbar:focus-visible,
		.dala-scroll__stepper:focus-visible {
			outline-color: ButtonText;
		}

		.dala-scroll__viewport:focus-visible {
			outline-color: ButtonText;
		}
	}
</style>
