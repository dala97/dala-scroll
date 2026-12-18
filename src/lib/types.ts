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
	rootProps?: Omit<import('svelte/elements').HTMLAttributes<HTMLDivElement>, 'class' | 'style'>;
	viewportProps?: Omit<
		import('svelte/elements').HTMLAttributes<HTMLDivElement>,
		'id' | 'class' | 'style' | 'onscroll'
	>;
	onscroll?: (event: Event) => void;
	onscrollstart?: () => void;
	onscrollend?: () => void;
}
