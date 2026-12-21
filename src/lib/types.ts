export type DalaScrollOrientation = 'vertical' | 'horizontal' | 'both';
export type DalaScrollScrollbars = 'native' | 'custom' | 'none';
export type DalaScrollVisibility = 'auto' | 'always' | 'hover' | 'scroll';
export type DalaScrollStepper = 'none' | 'arrows';
export type DalaScrollAxis = 'x' | 'y';
export type DalaScrollWheelAxis = 'native' | 'auto';

export interface DalaScrollMetrics {
	readonly scrollTop: number;
	readonly scrollLeft: number;
	readonly maxScrollTop: number;
	readonly maxScrollLeft: number;
	readonly viewportWidth: number;
	readonly viewportHeight: number;
	readonly contentWidth: number;
	readonly contentHeight: number;
	readonly progressX: number;
	readonly progressY: number;
	readonly atStartX: boolean;
	readonly atEndX: boolean;
	readonly atStartY: boolean;
	readonly atEndY: boolean;
	readonly canScrollX: boolean;
	readonly canScrollY: boolean;
	readonly rtl: boolean;
}

export interface DalaScrollLabels {
	vertical?: string;
	horizontal?: string;
}

export interface DalaScrollStepperLabels {
	up?: string;
	down?: string;
	left?: string;
	right?: string;
}

export interface DalaScrollScrollbarContext {
	readonly axis: DalaScrollAxis;
	readonly thumbSize: number;
	readonly thumbOffset: number;
	readonly scrollPosition: number;
	readonly maxScroll: number;
	readonly progress: number;
	readonly canScroll: boolean;
	readonly scrolling: boolean;
	readonly dragging: boolean;
	readonly rtl: boolean;
}

export interface DalaScrollInstance {
	getViewport(): HTMLDivElement | undefined;
	getMetrics(): DalaScrollMetrics;
	scrollTo(options: ScrollToOptions): void;
	scrollTo(top: number, left?: number): void;
	scrollBy(options: ScrollToOptions): void;
	scrollBy(top: number, left?: number): void;
	scrollToStart(axis?: DalaScrollAxis): void;
	scrollToEnd(axis?: DalaScrollAxis): void;
}

export interface DalaScrollProps {
	children?: import('svelte').Snippet;
	orientation?: DalaScrollOrientation;
	scrollbars?: DalaScrollScrollbars;
	visibility?: DalaScrollVisibility;
	scrollTop?: number;
	scrollLeft?: number;
	metrics?: DalaScrollMetrics;
	step?: number;
	minThumbSize?: number;
	scrollingTimeout?: number;
	wheelAxis?: DalaScrollWheelAxis;
	focusable?: boolean;
	viewportId?: string;
	scrollbarLabels?: DalaScrollLabels;
	stepper?: DalaScrollStepper;
	stepperClass?: string;
	stepperLabels?: DalaScrollStepperLabels;
	class?: string;
	style?: string;
	viewportClass?: string;
	viewportStyle?: string;
	scrollbarClass?: string;
	thumbClass?: string;
	cornerClass?: string;
	rootContent?: import('svelte').Snippet;
	scrollbarContent?: import('svelte').Snippet<[DalaScrollScrollbarContext]>;
	thumbContent?: import('svelte').Snippet<[DalaScrollScrollbarContext]>;
	rootProps?: Omit<import('svelte/elements').HTMLAttributes<HTMLDivElement>, 'class' | 'style'>;
	viewportProps?: Omit<
		import('svelte/elements').HTMLAttributes<HTMLDivElement>,
		'id' | 'class' | 'style' | 'onscroll'
	>;
	onscroll?: (event: Event) => void;
	onscrollstart?: () => void;
	onscrollend?: () => void;
}
