import { createRawSnippet, flushSync, type ComponentProps } from 'svelte';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DalaScroll from './DalaScroll.svelte';
import { DalaScrollDust } from './presets/dust';
import { DalaScrollSpider } from './presets/spider';
import { DalaScrollWater } from './presets/water';
import type { DalaScrollAxis, DalaScrollMetrics, DalaScrollScrollbarContext } from './types';

const SIZE_STYLE = 'width: 200px; height: 200px';

type ScrollInstance = {
	getMetrics(): DalaScrollMetrics;
	scrollTo(options: ScrollToOptions | number, left?: number): void;
	scrollToEnd(axis?: DalaScrollAxis): void;
};

function content(width = 800, height = 800) {
	return createRawSnippet(() => ({
		render: () => `<div style="width: ${width}px; height: ${height}px">content</div>`
	}));
}

function getViewport(container: HTMLElement): HTMLDivElement {
	const viewport = container.querySelector<HTMLDivElement>('[data-dala-scroll-viewport]');
	if (!viewport) throw new Error('Viewport not found');

	return viewport;
}

function getScrollbar(container: HTMLElement, orientation: 'vertical' | 'horizontal'): HTMLElement {
	const scrollbar = container.querySelector<HTMLElement>(
		`[data-dala-scroll-scrollbar][data-orientation="${orientation}"]`
	);
	if (!scrollbar) throw new Error(`${orientation} scrollbar not found`);

	return scrollbar;
}

function getThumb(scrollbar: HTMLElement): HTMLElement {
	const thumb = scrollbar.querySelector<HTMLElement>('[data-dala-scroll-thumb]');
	if (!thumb) throw new Error('Scrollbar thumb not found');

	return thumb;
}

// Reads the rotation applied to the arrow glyph of a stepper button.
function chevronRotation(button: HTMLElement): number {
	const transform = getComputedStyle(button, '::before').transform;
	const match = /matrix\(([^)]+)\)/.exec(transform);
	if (!match) throw new Error(`Unexpected transform: ${transform}`);

	const [a, b] = match[1].split(',').map((value) => Number.parseFloat(value));

	return Math.round((Math.atan2(b, a) * 180) / Math.PI);
}

async function renderScroll(options: ComponentProps<typeof DalaScroll>) {
	const result = await render(DalaScroll, options);

	return { ...result, component: result.component as ScrollInstance };
}

describe('DalaScroll.svelte', () => {
	it('scrolls vertically and reports vertical metrics', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'none',
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		expect(getComputedStyle(viewport).overflowY).toBe('auto');
		expect(getComputedStyle(viewport).overflowX).toBe('hidden');
		expect(component.getMetrics().canScrollX).toBe(false);

		component.scrollToEnd('y');
		flushSync();

		expect(viewport.scrollTop).toBeGreaterThan(0);
		expect(component.getMetrics().atEndY).toBe(true);
	});

	it('scrolls horizontally and reports horizontal metrics', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'none',
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		expect(getComputedStyle(viewport).overflowX).toBe('auto');
		expect(getComputedStyle(viewport).overflowY).toBe('hidden');
		expect(component.getMetrics().canScrollY).toBe(false);

		component.scrollToEnd('x');
		flushSync();

		expect(viewport.scrollLeft).toBeGreaterThan(0);
		expect(component.getMetrics().atEndX).toBe(true);
	});

	it('renders accessible custom scrollbars for both axes', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'both',
			scrollbars: 'custom',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const scrollbars = Array.from(
			container.querySelectorAll<HTMLElement>('[data-dala-scroll-scrollbar]')
		);

		expect(scrollbars).toHaveLength(2);
		expect(scrollbars[0]?.getAttribute('aria-orientation')).toBe('vertical');
		expect(scrollbars[1]?.getAttribute('aria-orientation')).toBe('horizontal');

		await expect
			.poll(() => component.getMetrics().canScrollX && component.getMetrics().canScrollY)
			.toBe(true);

		expect(scrollbars[0]?.getAttribute('aria-disabled')).toBe('false');
		expect(scrollbars[1]?.getAttribute('aria-disabled')).toBe('false');

		component.scrollToEnd('y');
		component.scrollToEnd('x');
		flushSync();

		expect(scrollbars[0]?.getAttribute('aria-valuenow')).toBe('100');
		expect(scrollbars[1]?.getAttribute('aria-valuenow')).toBe('100');
		expect(component.getMetrics().progressY).toBe(1);
		expect(component.getMetrics().progressX).toBe(1);

		const verticalThumb = scrollbars[0]?.querySelector<HTMLElement>('[data-dala-scroll-thumb]');
		expect(verticalThumb?.style.getPropertyValue('--dala-scroll-thumb-size')).not.toBe('0px');
	});

	it('applies thumb background styling inside the track', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			style: `${SIZE_STYLE}; --dala-scroll-thumb-background: linear-gradient(180deg, #2dd4bf, #0ea5e9)`
		});

		const scrollbar = getScrollbar(container, 'vertical');
		const thumb = getThumb(scrollbar);

		expect(getComputedStyle(scrollbar).boxSizing).toBe('border-box');
		expect(getComputedStyle(thumb).boxSizing).toBe('border-box');
		expect(getComputedStyle(thumb).backgroundImage).toContain('linear-gradient');
	});

	it('supports rootContent, scrollbarContent, and thumbContent snippets with scrollbar context', async () => {
		const rootContent = createRawSnippet(() => ({
			render: () => '<span data-custom-root></span>'
		}));
		const scrollbarContent = createRawSnippet<[DalaScrollScrollbarContext]>((context) => ({
			render: () => `<span data-custom-scrollbar="${context().axis}"></span>`
		}));
		const thumbContent = createRawSnippet<[DalaScrollScrollbarContext]>((context) => ({
			render: () => `<span data-custom-thumb="${context().axis}"></span>`
		}));

		const { container } = await renderScroll({
			children: content(),
			orientation: 'both',
			scrollbars: 'custom',
			visibility: 'always',
			rootContent,
			scrollbarContent,
			thumbContent,
			style: SIZE_STYLE
		});

		const verticalBar = getScrollbar(container, 'vertical');
		const horizontalBar = getScrollbar(container, 'horizontal');

		expect(container.querySelector('[data-custom-root]')).not.toBeNull();
		expect(verticalBar.querySelector('[data-custom-scrollbar="y"]')).not.toBeNull();
		expect(horizontalBar.querySelector('[data-custom-scrollbar="x"]')).not.toBeNull();
		expect(getThumb(verticalBar).querySelector('[data-custom-thumb="y"]')).not.toBeNull();
		expect(getThumb(horizontalBar).querySelector('[data-custom-thumb="x"]')).not.toBeNull();
	});

	it('renders the gooey water layers in DalaScrollWater', async () => {
		const { container } = await render(DalaScrollWater, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'vertical');
		const thumb = getThumb(scrollbar);
		const filter = container.querySelector<SVGFilterElement>(
			'svg.dala-scroll__water-filter-defs filter'
		);
		const root = container.querySelector<HTMLElement>('[data-dala-scroll]');

		expect(thumb.querySelector('.dala-scroll__water-drop')).not.toBeNull();
		expect(thumb.querySelectorAll('.dala-scroll__water-droplet')).toHaveLength(3);
		expect(filter).not.toBeNull();
		expect(filter?.querySelector('feGaussianBlur')).not.toBeNull();
		expect(filter?.querySelector('feColorMatrix')).not.toBeNull();
		expect(root?.style.getPropertyValue('--dala-scroll-water-filter')).toBe(`url(#${filter?.id})`);
	});

	it('keeps the core DalaScroll primitive free of preset layers', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const thumb = getThumb(getScrollbar(container, 'vertical'));

		expect(thumb.querySelector('.dala-scroll__water-drop')).toBeNull();
		expect(thumb.querySelector('.dala-scroll__dust-deep')).toBeNull();
		expect(container.querySelector('.dala-scroll__water-filter-defs')).toBeNull();
	});

	it('removes border radius when square is enabled on DalaScrollWater', async () => {
		const { container } = await render(DalaScrollWater, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			square: true,
			style: SIZE_STYLE
		});

		const thumb = getThumb(getScrollbar(container, 'vertical'));
		const drop = thumb.querySelector<HTMLElement>('.dala-scroll__water-drop');
		const droplet = thumb.querySelector<HTMLElement>('.dala-scroll__water-droplet');
		const filter = container.querySelector<SVGFilterElement>(
			'svg.dala-scroll__water-filter-defs filter'
		);

		expect(drop).not.toBeNull();
		expect(droplet).not.toBeNull();
		expect(filter?.querySelector('feMerge')).not.toBeNull();
		expect(getComputedStyle(drop!).borderTopLeftRadius).toBe('0px');
		expect(getComputedStyle(droplet!).borderTopLeftRadius).toBe('0px');
	});

	it('feathers the dust thumb inward and keeps the track free of dust fragments', async () => {
		const { container } = await render(DalaScrollDust, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'vertical');
		const thumb = getThumb(scrollbar);
		const thumbStyles = getComputedStyle(thumb);

		expect(getComputedStyle(scrollbar, '::before').content).toBe('none');
		expect(getComputedStyle(scrollbar, '::after').content).toBe('none');
		expect(thumbStyles.maskImage || thumbStyles.webkitMaskImage).toContain('linear-gradient');
	});

	it('keeps the dust scrollbar overflow visible without track styles when track is false', async () => {
		const { container } = await render(DalaScrollDust, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			track: false,
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'vertical');
		const styles = getComputedStyle(scrollbar);

		expect(styles.overflow).toBe('visible');
		expect(styles.boxShadow).toBe('none');
	});

	it('omits floating dust particle nodes and pseudo-elements when particles is false', async () => {
		const { container } = await render(DalaScrollDust, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			particles: false,
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'vertical');
		const thumb = getThumb(scrollbar);

		expect(thumb.querySelector('.dala-scroll__dust-deep')).toBeNull();
		expect(scrollbar.querySelector('.dala-scroll__dust-wake')).toBeNull();
		expect(getComputedStyle(scrollbar, '::before').content).toBe('none');
		expect(getComputedStyle(scrollbar, '::after').content).toBe('none');
		expect(getComputedStyle(thumb, '::before').content).toBe('none');
	});

	it('stirs dust parallax and wake motes when scrolling with DalaScrollDust', async () => {
		const result = await render(DalaScrollDust, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			style: SIZE_STYLE
		});
		const { container } = result;
		const component = result.component as ScrollInstance;

		const root = container.querySelector<HTMLElement>('[data-dala-scroll]');
		const scrollbar = getScrollbar(container, 'vertical');
		const thumb = getThumb(scrollbar);

		expect(thumb.querySelector('.dala-scroll__dust-deep')).not.toBeNull();
		expect(scrollbar.querySelectorAll('.dala-scroll__dust-mote')).toHaveLength(6);

		await expect.poll(() => component.getMetrics()?.canScrollY).toBe(true);
		component.scrollTo(120);

		await expect
			.poll(() => Number(root?.style.getPropertyValue('--_dust-scroll-y') ?? 0))
			.toBeGreaterThan(0);
	});

	it('renders 8 joined spider legs without visible foothold dots and steps on scroll in DalaScrollSpider', async () => {
		const result = await render(DalaScrollSpider, {
			children: content(),
			orientation: 'vertical',
			visibility: 'always',
			style: SIZE_STYLE
		});
		const { container } = result;
		const component = result.component as ScrollInstance;

		const scrollbar = getScrollbar(container, 'vertical');

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);
		await expect.poll(() => scrollbar.querySelectorAll('.dala-scroll__spider-leg').length).toBe(8);
		expect(scrollbar.querySelectorAll('.dala-scroll__spider-point')).toHaveLength(0);

		const initialPaths = Array.from(
			scrollbar.querySelectorAll<SVGPathElement>('.dala-scroll__spider-leg')
		).map((leg) => leg.getAttribute('d'));

		component.scrollTo(120);

		await expect
			.poll(() =>
				Array.from(scrollbar.querySelectorAll<SVGPathElement>('.dala-scroll__spider-leg')).map(
					(leg) => leg.getAttribute('d')
				)
			)
			.not.toEqual(initialPaths);
	});

	it('handles right-to-left horizontal scrolling', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'none',
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);
		await expect.poll(() => component.getMetrics().rtl).toBe(true);

		component.scrollToEnd('x');
		flushSync();

		expect(viewport.scrollLeft).toBeLessThan(0);
		expect(component.getMetrics().atEndX).toBe(true);
		expect(component.getMetrics().progressX).toBe(1);
	});

	it('keeps the horizontal thumb inside the track in RTL', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'horizontal');
		const thumb = getThumb(scrollbar);

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		let trackRect = scrollbar.getBoundingClientRect();
		let thumbRect = thumb.getBoundingClientRect();

		expect(thumbRect.right).toBeLessThanOrEqual(trackRect.right + 0.5);
		expect(thumbRect.left).toBeGreaterThanOrEqual(trackRect.left - 0.5);
		expect(thumbRect.left + thumbRect.width / 2).toBeGreaterThan(
			trackRect.left + trackRect.width / 2
		);

		component.scrollToEnd('x');
		flushSync();

		trackRect = scrollbar.getBoundingClientRect();
		thumbRect = thumb.getBoundingClientRect();

		expect(thumbRect.right).toBeLessThanOrEqual(trackRect.right + 0.5);
		expect(thumbRect.left).toBeGreaterThanOrEqual(trackRect.left - 0.5);
		expect(thumbRect.left + thumbRect.width / 2).toBeLessThan(trackRect.left + trackRect.width / 2);
	});

	it('drags the horizontal thumb in RTL', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'horizontal');
		const thumb = getThumb(scrollbar);

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		const trackRect = scrollbar.getBoundingClientRect();
		const thumbRect = thumb.getBoundingClientRect();

		await userEvent.pointer([
			{
				target: thumb,
				coords: { x: thumbRect.width / 2, y: thumbRect.height / 2 },
				keys: '[MouseLeft>]'
			},
			{
				target: scrollbar,
				coords: { x: trackRect.width * 0.2, y: trackRect.height / 2 },
				keys: '[/MouseLeft]'
			}
		]);
		flushSync();

		expect(component.getMetrics().scrollLeft).toBeLessThan(0);
		expect(component.getMetrics().progressX).toBeGreaterThan(0);
	});

	it('clicks the RTL track toward the end', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'horizontal');

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		const trackRect = scrollbar.getBoundingClientRect();

		await userEvent.pointer({
			target: scrollbar,
			coords: { x: trackRect.width * 0.2, y: trackRect.height / 2 },
			keys: '[MouseLeft]'
		});
		flushSync();

		expect(component.getMetrics().scrollLeft).toBeLessThan(0);
		expect(component.getMetrics().progressX).toBeGreaterThan(0.5);
	});

	it('supports RTL keyboard navigation on custom scrollbars', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			step: 50,
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'horizontal');

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		const max = component.getMetrics().maxScrollLeft;

		scrollbar.focus();
		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(-50);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(0);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(-180);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(0);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(-max);
		expect(component.getMetrics().atEndX).toBe(true);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(0);
		expect(component.getMetrics().atStartX).toBe(true);
	});

	it('marks non-scrollable custom scrollbars as disabled', async () => {
		const { container } = await renderScroll({
			children: content(100, 100),
			orientation: 'both',
			scrollbars: 'custom',
			visibility: 'always',
			viewportProps: { 'aria-label': 'Small content' },
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);
		const scrollbars = Array.from(
			container.querySelectorAll<HTMLElement>('[data-dala-scroll-scrollbar]')
		);

		expect(viewport.getAttribute('role')).toBe('region');
		expect(viewport.tabIndex).toBe(0);
		expect(scrollbars).toHaveLength(2);

		for (const scrollbar of scrollbars) {
			expect(scrollbar.getAttribute('aria-disabled')).toBe('true');
			expect(scrollbar.getAttribute('data-visible')).toBe('false');
			expect(scrollbar.tabIndex).toBe(-1);
			expect(getThumb(scrollbar).getAttribute('aria-hidden')).toBe('true');
		}
	});

	it('applies and reports bound scroll positions', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'none',
			scrollTop: 9999,
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		const max = component.getMetrics().maxScrollTop;
		expect(max).toBeGreaterThan(0);
		await expect.poll(() => viewport.scrollTop).toBe(max);
		await expect.poll(() => component.getMetrics().scrollTop).toBe(max);
	});

	it('re-measures after content changes', async () => {
		const { component, rerender } = await renderScroll({
			children: content(100, 100),
			orientation: 'both',
			scrollbars: 'none',
			style: SIZE_STYLE
		});

		await expect.poll(() => component.getMetrics().viewportWidth).toBe(200);
		expect(component.getMetrics().canScrollX).toBe(false);

		await rerender({ children: content(800, 800) });

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);
		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);
	});

	it('keeps multiple instances independent', async () => {
		const first = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'none',
			style: SIZE_STYLE
		});
		const second = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'none',
			style: SIZE_STYLE
		});

		await expect.poll(() => first.component.getMetrics().canScrollY).toBe(true);
		await expect.poll(() => second.component.getMetrics().canScrollY).toBe(true);

		first.component.scrollToEnd('y');

		await expect
			.poll(() => first.component.getMetrics().scrollTop)
			.toBe(first.component.getMetrics().maxScrollTop);
		expect(second.component.getMetrics().scrollTop).toBe(0);
	});

	it('supports keyboard navigation on custom scrollbars', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			step: 50,
			style: SIZE_STYLE
		});

		const scrollbar = container.querySelector<HTMLElement>('[data-dala-scroll-scrollbar]');
		if (!scrollbar) throw new Error('Scrollbar not found');

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollTop).toBe(50);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
		flushSync();

		expect(component.getMetrics().atEndY).toBe(true);
	});

	it('supports PageUp and PageDown on horizontal scrollbars', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'horizontal');

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		scrollbar.focus();

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(180);

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(0);
	});

	it('shows a focus ring on the scrollbar for keyboard focus but not pointer focus', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'vertical');

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		const trackRect = scrollbar.getBoundingClientRect();

		await userEvent.pointer({
			target: scrollbar,
			coords: { x: trackRect.width / 2, y: trackRect.height * 0.75 },
			keys: '[MouseLeft]'
		});
		flushSync();

		expect(document.activeElement).toBe(scrollbar);
		expect(getComputedStyle(scrollbar).outlineStyle).toBe('none');

		scrollbar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		flushSync();

		const style = getComputedStyle(scrollbar);
		expect(style.outlineStyle).toBe('solid');
		expect(style.outlineWidth).toBe('2px');
	});

	it('shows a focus ring on the viewport', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'none',
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);

		await userEvent.keyboard('{Tab}');

		expect(document.activeElement).toBe(viewport);

		const style = getComputedStyle(viewport);
		expect(style.outlineStyle).toBe('solid');
		expect(style.outlineWidth).toBe('2px');
	});

	it('reports scroll start and end lifecycle events', async () => {
		let starts = 0;
		let ends = 0;

		const { component } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'none',
			scrollingTimeout: 40,
			onscrollstart: () => {
				starts += 1;
			},
			onscrollend: () => {
				ends += 1;
			},
			style: SIZE_STYLE
		});

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		component.scrollToEnd('y');

		await expect.poll(() => starts).toBe(1);
		await expect.poll(() => ends).toBe(1);
	});

	it('cleans up after unmount during scrolling', async () => {
		const { component, unmount } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			style: SIZE_STYLE
		});

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		component.scrollTo({ top: 200, behavior: 'smooth' });
		await unmount();

		await new Promise((resolve) => setTimeout(resolve, 50));
	});

	it('renders optional stepper buttons outside the scrollbar role', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			step: 60,
			style: SIZE_STYLE
		});

		const buttons = Array.from(
			container.querySelectorAll<HTMLButtonElement>('[data-dala-scroll-stepper]')
		);

		expect(buttons).toHaveLength(2);
		expect(buttons[0]?.getAttribute('aria-label')).toBe('Scroll up');
		expect(buttons[1]?.getAttribute('aria-label')).toBe('Scroll down');
		expect(
			getScrollbar(container, 'vertical').querySelector('[data-dala-scroll-stepper]')
		).toBeNull();

		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		expect(buttons[0]?.disabled).toBe(true);
		expect(buttons[1]?.disabled).toBe(false);

		await userEvent.click(buttons[1]);
		flushSync();

		expect(component.getMetrics().scrollTop).toBe(60);
		expect(buttons[0]?.disabled).toBe(false);

		await userEvent.click(buttons[0]);
		flushSync();

		expect(component.getMetrics().scrollTop).toBe(0);
		expect(buttons[0]?.disabled).toBe(true);
	});

	it('reserves track space for the stepper buttons', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			style: `${SIZE_STYLE}; --dala-scroll-stepper-size: 20px`
		});

		const scrollbar = getScrollbar(container, 'vertical');
		const thumb = getThumb(scrollbar);
		const computed = getComputedStyle(scrollbar);

		expect(computed.paddingTop).toBe('20px');
		expect(computed.paddingBottom).toBe('20px');
		await expect
			.poll(() => thumb.style.getPropertyValue('--dala-scroll-thumb-offset'))
			.toBe('20px');
	});

	it('mirrors the horizontal stepper in RTL', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			step: 50,
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		const buttons = Array.from(
			container.querySelectorAll<HTMLButtonElement>('[data-dala-scroll-stepper]')
		);

		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		expect(buttons[0]?.getAttribute('aria-label')).toBe('Scroll right');
		expect(buttons[1]?.getAttribute('aria-label')).toBe('Scroll left');

		await userEvent.click(buttons[1]);
		flushSync();

		expect(component.getMetrics().scrollLeft).toBe(-50);
	});

	it('accepts custom stepper labels', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			stepperLabels: { up: 'Subir', down: 'Bajar' },
			style: SIZE_STYLE
		});

		const buttons = Array.from(
			container.querySelectorAll<HTMLButtonElement>('[data-dala-scroll-stepper]')
		);

		expect(buttons[0]?.getAttribute('aria-label')).toBe('Subir');
		expect(buttons[1]?.getAttribute('aria-label')).toBe('Bajar');
	});

	it('does not render stepper buttons without custom scrollbars', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'native',
			stepper: 'arrows',
			style: SIZE_STYLE
		});

		expect(container.querySelectorAll('[data-dala-scroll-stepper]')).toHaveLength(0);
	});

	it('renders stepper buttons without native chrome', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			style: SIZE_STYLE
		});

		const button = container.querySelector<HTMLButtonElement>('[data-dala-scroll-stepper]');
		if (!button) throw new Error('Stepper button not found');

		const computed = getComputedStyle(button);

		expect(computed.borderTopWidth).toBe('0px');
		expect(computed.borderTopStyle).toBe('none');
		expect(computed.backgroundColor).toBe('rgba(0, 0, 0, 0)');
	});

	it('points the vertical stepper chevrons up and down', async () => {
		const { container } = await renderScroll({
			children: content(),
			orientation: 'vertical',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			style: SIZE_STYLE
		});

		const buttons = Array.from(
			container.querySelectorAll<HTMLElement>('[data-dala-scroll-stepper]')
		);

		expect(chevronRotation(buttons[0])).toBe(-45);
		expect(chevronRotation(buttons[1])).toBe(135);
	});

	it('points the horizontal stepper chevrons with the scroll direction', async () => {
		const { container: ltr, component: ltrComponent } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			style: SIZE_STYLE
		});

		await expect.poll(() => ltrComponent.getMetrics().canScrollX).toBe(true);

		const ltrButtons = Array.from(ltr.querySelectorAll<HTMLElement>('[data-dala-scroll-stepper]'));

		expect(chevronRotation(ltrButtons[0])).toBe(-135);
		expect(chevronRotation(ltrButtons[1])).toBe(45);

		const { container: rtl, component: rtlComponent } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			stepper: 'arrows',
			rootProps: { dir: 'rtl' },
			style: SIZE_STYLE
		});

		// The direction is read while measuring, so wait for it before checking the glyphs.
		await expect.poll(() => rtlComponent.getMetrics().rtl).toBe(true);

		const rtlButtons = Array.from(rtl.querySelectorAll<HTMLElement>('[data-dala-scroll-stepper]'));

		expect(chevronRotation(rtlButtons[0])).toBe(45);
		expect(chevronRotation(rtlButtons[1])).toBe(-135);
	});

	it('scrolls horizontally on vertical wheel when wheelAxis is auto and vertical cannot scroll', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'horizontal',
			scrollbars: 'custom',
			visibility: 'always',
			wheelAxis: 'auto',
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);
		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);
		expect(component.getMetrics().canScrollY).toBe(false);

		const wheelRight = new WheelEvent('wheel', {
			deltaY: 60,
			cancelable: true,
			bubbles: true
		});
		viewport.dispatchEvent(wheelRight);

		expect(wheelRight.defaultPrevented).toBe(true);
		expect(viewport.scrollLeft).toBe(60);

		component.scrollToEnd('x');
		await expect.poll(() => component.getMetrics().atEndX).toBe(true);

		const wheelPastEnd = new WheelEvent('wheel', {
			deltaY: 60,
			cancelable: true,
			bubbles: true
		});
		viewport.dispatchEvent(wheelPastEnd);

		expect(wheelPastEnd.defaultPrevented).toBe(false);
	});

	it('keeps vertical wheel behavior when wheelAxis is auto and vertical can scroll', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'both',
			scrollbars: 'custom',
			visibility: 'always',
			wheelAxis: 'auto',
			style: SIZE_STYLE
		});

		const viewport = getViewport(container);
		await expect.poll(() => component.getMetrics().canScrollY).toBe(true);

		const event = new WheelEvent('wheel', {
			deltaY: 60,
			cancelable: true,
			bubbles: true
		});
		viewport.dispatchEvent(event);

		expect(event.defaultPrevented).toBe(false);
		expect(viewport.scrollLeft).toBe(0);
	});

	it('scrolls horizontally when wheeling over the horizontal scrollbar even in native mode', async () => {
		const { container, component } = await renderScroll({
			children: content(),
			orientation: 'both',
			scrollbars: 'custom',
			visibility: 'always',
			style: SIZE_STYLE
		});

		const scrollbar = getScrollbar(container, 'horizontal');
		const viewport = getViewport(container);
		await expect.poll(() => component.getMetrics().canScrollX).toBe(true);

		const event = new WheelEvent('wheel', {
			deltaY: 50,
			cancelable: true,
			bubbles: true
		});
		scrollbar.dispatchEvent(event);

		expect(event.defaultPrevented).toBe(true);
		expect(viewport.scrollLeft).toBe(50);
	});
});
