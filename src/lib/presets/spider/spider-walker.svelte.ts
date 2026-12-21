import type { DalaScrollAxis } from '../../types';

export interface SpiderLegPath {
	readonly index: number;
	readonly d: string;
}

export interface SpiderFootprint {
	readonly id: number;
	readonly x: number;
	readonly y: number;
	readonly radius: number;
	readonly alpha: number;
}

type FootprintInternal = {
	readonly id: number;
	readonly along: number;
	readonly cross: number;
	readonly bornAt: number;
};

type FootholdPoint = {
	readonly id: number;
	readonly along: number;
	readonly cross: number;
	readonly side: -1 | 1;
};

type PairSpec = {
	alongFactor: number;
	crossFactor: number;
	bendDir: -1 | 1;
};

type LegInternal = {
	index: number;
	pairIndex: number;
	side: -1 | 1;
	alongFactor: number;
	crossFactor: number;
	bendDir: -1 | 1;
	pointId: number;
	toPointId: number;
	footAlong: number;
	footCross: number;
	fromAlong: number;
	fromCross: number;
	toAlong: number;
	toCross: number;
	stepping: boolean;
	progress: number;
};

const PAIR_SPECS: readonly PairSpec[] = [
	{ alongFactor: -1, crossFactor: 0.72, bendDir: -1 },
	{ alongFactor: -0.38, crossFactor: 0.98, bendDir: -1 },
	{ alongFactor: 0.38, crossFactor: 0.98, bendDir: 1 },
	{ alongFactor: 1, crossFactor: 0.72, bendDir: 1 }
];

// Imaginary head direction: +1 points toward increasing `along` (down in vertical, right in horizontal).
const HEAD_SIGN: 1 | -1 = 1;
// Foothold line used by the side-view variant: the outer edge (wall side).
const SIDE_VIEW_LANE: -1 | 1 = 1;
// Move the side-view hub toward the wall while knees keep their original geometry.
const SIDE_VIEW_HUB_SHIFT = 0.5;

function roundCoord(value: number): number {
	return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

const IDLE_AMPLITUDE = 2;
const IDLE_DIRECTION_MS = 900;
const IDLE_FRAME_MS = 32;
const IDLE_EASE_MS = 260;
const FOOTPRINT_LIFETIME_MS = 500;
const FOOTPRINT_FADE_IN_MS = 80;
const FOOTPRINT_HOLD_RATIO = 0.55;
const FOOTPRINT_MAX_COUNT = 20;

function footprintAlpha(age: number): number {
	if (age <= 0 || age >= FOOTPRINT_LIFETIME_MS) return 0;

	const fadeIn = Math.min(1, age / FOOTPRINT_FADE_IN_MS);
	const holdUntil = FOOTPRINT_LIFETIME_MS * FOOTPRINT_HOLD_RATIO;
	if (age <= holdUntil) return fadeIn;

	const fadeOut = 1 - (age - holdUntil) / (FOOTPRINT_LIFETIME_MS - holdUntil);
	return fadeIn * clamp(fadeOut, 0, 1);
}

export class SpiderWalker {
	readonly axis: DalaScrollAxis;

	legs = $state.raw<SpiderLegPath[]>([]);
	footprints = $state.raw<SpiderFootprint[]>([]);

	#sideView: boolean;
	#points: FootholdPoint[] = [];
	#legStates: LegInternal[] = [];
	#footprints: FootprintInternal[] = [];
	#nextFootprintId = 0;
	#trackLength = 0;
	#trackThickness = 0;
	#hubAlong = 0;
	#targetAlong = 0;
	#lastMoveTime = 0;
	#lastStepStartTime = 0;
	#lastSteppedSide: -1 | 1 = 1;
	#lastPairBySide: [number, number] = [-1, -1];
	#lastVelocity = 0;
	#reducedMotion = false;
	#idleAlong = 0;
	#idleCross = 0;
	#idleTargetAlong = 0;
	#idleTargetCross = 0;
	#nextIdleShiftAt = 0;
	#lastIdleFrameTime = 0;
	#frameId = 0;
	#lastFrameTime = 0;
	#dirty = false;
	#hasPositioned = false;

	constructor(axis: DalaScrollAxis, sideView = false) {
		this.axis = axis;
		this.#sideView = sideView;
	}

	setTrackSize(width: number, height: number): void {
		const length = this.axis === 'y' ? height : width;
		const thickness = this.axis === 'y' ? width : height;

		if (length <= 0 || thickness <= 0) return;

		const lengthDelta = Math.abs(length - this.#trackLength);
		const thicknessDelta = Math.abs(thickness - this.#trackThickness);

		if (this.#points.length > 0 && lengthDelta < 4 && thicknessDelta < 2) {
			return;
		}

		this.#trackLength = length;
		this.#trackThickness = thickness;
		this.#generatePoints();
		this.#plantAllLegs();
		this.#commitVisuals();
		if (!this.#reducedMotion) this.#ensureFrame();
	}

	setTarget(hubAlong: number, hasThumb: boolean, reducedMotion: boolean): void {
		this.#reducedMotion = reducedMotion;

		if (this.#trackLength <= 0 || this.#trackThickness <= 0) {
			this.#targetAlong = hubAlong;
			this.#hubAlong = hubAlong;
			if (hasThumb) this.#hasPositioned = true;
			return;
		}

		if (reducedMotion || (hasThumb && !this.#hasPositioned)) {
			if (hasThumb) this.#hasPositioned = true;
			this.#cancelFrame();
			this.#targetAlong = hubAlong;
			this.#hubAlong = hubAlong;
			this.#lastVelocity = 0;
			this.#idleAlong = 0;
			this.#idleCross = 0;
			this.#plantAllLegs();
			this.#commitVisuals();
			if (!reducedMotion) this.#ensureFrame();
			return;
		}

		const prevTarget = this.#targetAlong;
		this.#targetAlong = hubAlong;

		if (this.#legStates.length === 0) {
			this.#hubAlong = hubAlong;
			this.#plantAllLegs();
			this.#commitVisuals();
			if (!reducedMotion) this.#ensureFrame();
			return;
		}

		const alongReach = this.#alongReach();
		const jumpDistance = Math.abs(hubAlong - this.#hubAlong);

		// Re-plant legs directly only on very large jumps (such as long track clicks or scrollToEnd).
		if (jumpDistance > alongReach * 8) {
			this.#hubAlong = hubAlong;
			this.#lastVelocity = 0;
			this.#plantAllLegs();
			this.#commitVisuals();
			if (!reducedMotion) this.#ensureFrame();
			return;
		}

		if (Math.abs(hubAlong - prevTarget) > 0.05) {
			this.#lastMoveTime = performance.now();
			this.#dirty = true;
			this.#ensureFrame();
		}
	}

	destroy(): void {
		this.#cancelFrame();
	}

	#alongReach(): number {
		return this.#trackThickness * 0.9;
	}

	#crossReach(): number {
		return this.#trackThickness * 0.56;
	}

	#cellStep(): number {
		const reach = this.#alongReach();
		return Math.max(3.5, reach * (this.#sideView ? 0.34 : 0.74));
	}

	#roleMargin(): number {
		return Math.max(1.5, this.#alongReach() * 0.14);
	}

	#idleAmplitude(): number {
		return Math.min(IDLE_AMPLITUDE, this.#alongReach() * 0.12);
	}

	#searchSide(side: -1 | 1): -1 | 1 {
		return this.#sideView ? SIDE_VIEW_LANE : side;
	}

	#idealCross(crossFactor: number, side: -1 | 1): number {
		const crossReach = this.#crossReach();
		if (this.#sideView) return SIDE_VIEW_LANE * 0.85 * crossReach;
		return crossFactor * crossReach * side;
	}

	#alongShift(pairIndex: number, side: -1 | 1): number {
		// Stagger opposite-side legs so paired feet do not align at the same level.
		return (pairIndex % 2 === 0 ? 1 : -1) * side * 0.16;
	}

	#toXY(along: number, cross: number): { x: number; y: number } {
		const center = this.#trackThickness / 2;
		return this.axis === 'y'
			? { x: roundCoord(center + cross), y: roundCoord(along) }
			: { x: roundCoord(along), y: roundCoord(center + cross) };
	}

	#generatePoints(): void {
		const points: FootholdPoint[] = [];
		const cellStep = this.#cellStep();
		const stagger = cellStep * 0.5;
		const crossReach = this.#crossReach();
		const edgePad = cellStep * 0.25;
		const minAlong = -edgePad;
		const maxAlong = this.#trackLength + edgePad;
		const count = Math.max(4, Math.ceil((maxAlong - minAlong) / cellStep) + 1);
		const sides: readonly (-1 | 1)[] = this.#sideView ? [SIDE_VIEW_LANE] : [-1, 1];
		let id = 0;

		for (const side of sides) {
			const sideOffset = side === 1 ? stagger : 0;
			const cross = side * 0.85 * crossReach;
			let lastAlong = Number.NaN;

			for (let c = 0; c < count; c += 1) {
				const along = clamp(minAlong + c * cellStep + sideOffset, minAlong, maxAlong);
				if (Math.abs(along - lastAlong) < 1) continue;

				points.push({ id, along, cross, side });
				lastAlong = along;
				id += 1;
			}
		}

		this.#points = points;
	}

	#findBestPoint(
		side: -1 | 1,
		targetAlong: number,
		targetCross: number,
		ignoreLegIndex: number,
		minAlong = -Infinity,
		maxAlong = Infinity
	): FootholdPoint | null {
		let bestFree: FootholdPoint | null = null;
		let bestFreeScore = Infinity;
		let bestAny: FootholdPoint | null = null;
		let bestAnyScore = Infinity;

		for (const point of this.#points) {
			if (point.side !== side) continue;
			if (point.along < minAlong || point.along > maxAlong) continue;

			const da = point.along - targetAlong;
			const dc = point.cross - targetCross;
			const score = da * da + dc * dc;
			let occupied = false;

			// Prevent multiple legs from sharing the exact same foothold.
			for (const other of this.#legStates) {
				if (other.index === ignoreLegIndex) continue;
				if (other.pointId === point.id || (other.stepping && other.toPointId === point.id)) {
					occupied = true;
					break;
				}
			}

			if (!occupied && score < bestFreeScore) {
				bestFreeScore = score;
				bestFree = point;
			}

			if (score < bestAnyScore) {
				bestAnyScore = score;
				bestAny = point;
			}
		}

		return bestFree ?? bestAny;
	}

	#clearFootprints(): void {
		if (this.#footprints.length === 0 && this.footprints.length === 0) return;
		this.#footprints = [];
		this.footprints = [];
	}

	#addFootprint(along: number, cross: number, now: number): void {
		this.#footprints = this.#footprints.filter(
			(print) => print.along !== along || print.cross !== cross
		);
		this.#footprints.push({ id: this.#nextFootprintId, along, cross, bornAt: now });
		this.#nextFootprintId += 1;

		if (this.#footprints.length > FOOTPRINT_MAX_COUNT) {
			this.#footprints.splice(0, this.#footprints.length - FOOTPRINT_MAX_COUNT);
		}
	}

	#plantAllLegs(): void {
		const alongReach = this.#alongReach();
		const roleMargin = this.#roleMargin();
		const sides: readonly (-1 | 1)[] = this.#sideView ? [SIDE_VIEW_LANE] : [-1, 1];
		this.#clearFootprints();
		this.#legStates = [];
		let index = 0;

		for (let pairIndex = 0; pairIndex < PAIR_SPECS.length; pairIndex += 1) {
			const spec = PAIR_SPECS[pairIndex];
			const roleSign = spec.alongFactor * HEAD_SIGN >= 0 ? 1 : -1;

			for (const side of sides) {
				const idealAlong =
					this.#hubAlong + (spec.alongFactor + this.#alongShift(pairIndex, side)) * alongReach;
				const idealCross = this.#idealCross(spec.crossFactor, side);
				const searchSide = this.#searchSide(side);
				const strictMin = roleSign > 0 ? this.#hubAlong : -Infinity;
				const strictMax = roleSign < 0 ? this.#hubAlong : Infinity;
				const marginMin = roleSign > 0 ? this.#hubAlong + roleMargin : -Infinity;
				const marginMax = roleSign < 0 ? this.#hubAlong - roleMargin : Infinity;
				const point =
					this.#findBestPoint(searchSide, idealAlong, idealCross, index, marginMin, marginMax) ??
					this.#findBestPoint(searchSide, idealAlong, idealCross, index, strictMin, strictMax);
				const footAlong = point ? point.along : idealAlong;
				const footCross = point ? point.cross : idealCross;
				const pointId = point ? point.id : -1;

				this.#legStates.push({
					index,
					pairIndex,
					side,
					alongFactor: spec.alongFactor,
					crossFactor: spec.crossFactor,
					bendDir: spec.bendDir,
					pointId,
					toPointId: pointId,
					footAlong,
					footCross,
					fromAlong: footAlong,
					fromCross: footCross,
					toAlong: footAlong,
					toCross: footCross,
					stepping: false,
					progress: 1
				});

				index += 1;
			}
		}
	}

	#advanceIdle(now: number, dt: number): boolean {
		const beforeAlong = roundCoord(this.#idleAlong);
		const beforeCross = roundCoord(this.#idleCross);

		if (now >= this.#nextIdleShiftAt) {
			const angle = Math.random() * Math.PI * 2;
			const amplitude = this.#idleAmplitude();
			this.#idleTargetAlong = Math.cos(angle) * amplitude;
			this.#idleTargetCross = Math.sin(angle) * amplitude;
			this.#nextIdleShiftAt = now + IDLE_DIRECTION_MS * (0.7 + Math.random() * 0.6);
		}

		const ease = Math.min(1, dt / IDLE_EASE_MS);
		this.#idleAlong += (this.#idleTargetAlong - this.#idleAlong) * ease;
		this.#idleCross += (this.#idleTargetCross - this.#idleCross) * ease;

		return (
			roundCoord(this.#idleAlong) !== beforeAlong || roundCoord(this.#idleCross) !== beforeCross
		);
	}

	#ensureFrame(): void {
		if (this.#frameId !== 0 || typeof requestAnimationFrame === 'undefined') return;
		this.#lastFrameTime = performance.now();
		this.#frameId = requestAnimationFrame(this.#tick);
	}

	#cancelFrame(): void {
		if (this.#frameId !== 0 && typeof cancelAnimationFrame !== 'undefined') {
			cancelAnimationFrame(this.#frameId);
			this.#frameId = 0;
		}
	}

	#tick = (now: number): void => {
		this.#frameId = 0;
		if (this.#reducedMotion) return;

		const dt = Math.max(4, Math.min(48, now - this.#lastFrameTime));
		this.#lastFrameTime = now;

		if (this.#lastIdleFrameTime === 0) this.#lastIdleFrameTime = now;

		let idleChanged = false;
		if (now - this.#lastIdleFrameTime >= IDLE_FRAME_MS) {
			idleChanged = this.#advanceIdle(now, Math.min(96, now - this.#lastIdleFrameTime));
			this.#lastIdleFrameTime = now;
		}

		const alongReach = this.#alongReach();
		const roleMargin = this.#roleMargin();
		const prevAlong = this.#hubAlong;
		const deltaToTarget = this.#targetAlong - prevAlong;
		let nextHub =
			Math.abs(deltaToTarget) > 0.05
				? prevAlong + deltaToTarget * Math.min(1, dt / 24)
				: this.#targetAlong;

		// Keep the body within the legs' reach so feet do not stretch when scrolling fast.
		const hubDir = Math.sign(nextHub - prevAlong);
		if (hubDir !== 0 && this.#legStates.length > 0) {
			// Ensure enough room for two foothold cells between trailing feet and the body.
			const maxLag = Math.max(alongReach * 1.65, this.#cellStep() * 2.1 + roleMargin);
			let limit = hubDir > 0 ? Infinity : -Infinity;

			for (const leg of this.#legStates) {
				const isFront = leg.alongFactor * HEAD_SIGN >= 0;

				if (hubDir > 0) {
					limit = Math.min(limit, leg.footAlong + maxLag);
					if (isFront) limit = Math.min(limit, leg.footAlong - roleMargin);
				} else {
					limit = Math.max(limit, leg.footAlong - maxLag);
					if (!isFront) limit = Math.max(limit, leg.footAlong + roleMargin);
				}
			}

			if (hubDir > 0 && nextHub > limit) nextHub = Math.max(prevAlong, limit);
			if (hubDir < 0 && nextHub < limit) nextHub = Math.min(prevAlong, limit);
		}

		this.#hubAlong = nextHub;
		const moveDelta = this.#hubAlong - prevAlong;

		if (Math.abs(moveDelta) > 0.01) {
			this.#lastVelocity = moveDelta / dt;
		} else if (now - this.#lastMoveTime > 90) {
			this.#lastVelocity = 0;
		}

		const speedMag = Math.abs(this.#lastVelocity);
		const pendingLag = Math.abs(this.#targetAlong - this.#hubAlong);
		const pace = clamp(Math.max(speedMag / 0.35, pendingLag / (alongReach * 2.5)), 0, 1);
		const stepThreshold = alongReach * (0.48 - pace * 0.14);
		const stepDuration = clamp(100 - pace * 70, 30, 100);
		const staggerMs = stepDuration * (1 - pace * 0.75);
		const maxStepping = 1 + Math.floor(pace * 2.4);
		const directionSource =
			pendingLag > 0.05 ? this.#targetAlong - this.#hubAlong : this.#lastVelocity;
		const stepDirection = Math.abs(directionSource) > 0.01 ? Math.sign(directionSource) : 0;

		let anyStepping = false;
		let totalStepping = 0;

		// Advance active swing animations.
		for (const leg of this.#legStates) {
			if (!leg.stepping) continue;

			leg.progress = Math.min(1, leg.progress + dt / stepDuration);
			const t = leg.progress;
			const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

			leg.footAlong = leg.fromAlong + (leg.toAlong - leg.fromAlong) * eased;
			leg.footCross = leg.fromCross + (leg.toCross - leg.fromCross) * eased;

			if (leg.progress >= 1) {
				leg.stepping = false;
				leg.pointId = leg.toPointId;
				leg.footAlong = leg.toAlong;
				leg.footCross = leg.toCross;
				this.#addFootprint(leg.toAlong, leg.toCross, now);
			} else {
				anyStepping = true;
				totalStepping += 1;
			}
		}

		// Start legs in correlative order, alternating sides; fast scrolling allows limited overlap.
		const canStartStep = totalStepping < maxStepping && now - this.#lastStepStartTime >= staggerMs;
		if (canStartStep) {
			const idleSettling = stepDirection === 0 && now - this.#lastMoveTime > 45;
			const candidates: LegInternal[] = [];

			for (const leg of this.#legStates) {
				if (leg.stepping) continue;

				const idealAlong =
					this.#hubAlong +
					(leg.alongFactor + this.#alongShift(leg.pairIndex, leg.side)) * alongReach;
				const idealCross = this.#idealCross(leg.crossFactor, leg.side);
				let needsStep: boolean;

				if (stepDirection === 0) {
					const dist = Math.hypot(leg.footAlong - idealAlong, leg.footCross - idealCross);
					const threshold = idleSettling ? stepThreshold * 0.72 : stepThreshold;
					needsStep = dist > threshold;
				} else {
					const isFront = leg.alongFactor * HEAD_SIGN >= 0;
					const roleBlocked =
						stepDirection > 0
							? isFront && leg.footAlong - this.#hubAlong <= roleMargin + 1
							: !isFront && this.#hubAlong - leg.footAlong <= roleMargin + 1;

					needsStep = roleBlocked || (idealAlong - leg.footAlong) * stepDirection > stepThreshold;
				}

				if (needsStep) candidates.push(leg);
			}

			if (candidates.length > 0) {
				const forward = stepDirection >= 0;
				const sequence = forward ? [3, 2, 1, 0] : [0, 1, 2, 3];

				const orderedSide = (side: -1 | 1): LegInternal[] => {
					const sideIndex = side === 1 ? 1 : 0;
					const lastPair = this.#lastPairBySide[sideIndex];
					const start = lastPair < 0 ? 0 : (sequence.indexOf(lastPair) + 1) % sequence.length;
					const ordered: LegInternal[] = [];

					for (let i = 0; i < sequence.length; i += 1) {
						const pairIndex = sequence[(start + i) % sequence.length];
						const match = candidates.find((c) => c.side === side && c.pairIndex === pairIndex);
						if (match) ordered.push(match);
					}

					return ordered;
				};

				const preferredSide = this.#lastSteppedSide === 1 ? -1 : 1;
				const otherSide = preferredSide === 1 ? -1 : 1;
				const pool = [...orderedSide(preferredSide), ...orderedSide(otherSide)];

				for (const leg of pool) {
					const idealAlong =
						this.#hubAlong +
						(leg.alongFactor + this.#alongShift(leg.pairIndex, leg.side)) * alongReach;
					const idealCross = this.#idealCross(leg.crossFactor, leg.side);
					const searchSide = this.#searchSide(leg.side);
					const strideLead = stepDirection * alongReach * clamp(0.32 + pace * 0.8, 0.32, 1.05);
					const roleSign = leg.alongFactor * HEAD_SIGN >= 0 ? 1 : -1;
					const strictMin = roleSign > 0 ? this.#hubAlong : -Infinity;
					const strictMax = roleSign < 0 ? this.#hubAlong : Infinity;
					const marginMin = roleSign > 0 ? this.#hubAlong + roleMargin : -Infinity;
					const marginMax = roleSign < 0 ? this.#hubAlong - roleMargin : Infinity;
					const targetAlong = clamp(idealAlong + strideLead, strictMin, strictMax);
					let point = this.#findBestPoint(
						searchSide,
						targetAlong,
						idealCross,
						leg.index,
						marginMin,
						marginMax
					);
					if (!point || point.id === leg.pointId) {
						point = this.#findBestPoint(
							searchSide,
							targetAlong,
							idealCross,
							leg.index,
							strictMin,
							strictMax
						);
					}

					if (!point || point.id === leg.pointId) continue;

					// Keep the current foothold unless the new one is strictly closer to the target.
					const nextDist = (point.along - targetAlong) ** 2 + (point.cross - idealCross) ** 2;
					const currentDist =
						(leg.footAlong - targetAlong) ** 2 + (leg.footCross - idealCross) ** 2;
					if (nextDist >= currentDist - 1e-3) continue;

					leg.fromAlong = leg.footAlong;
					leg.fromCross = leg.footCross;
					leg.toAlong = point.along;
					leg.toCross = point.cross;
					leg.toPointId = point.id;
					leg.pointId = -1;
					leg.stepping = true;
					leg.progress = 0;

					this.#lastStepStartTime = now;
					this.#lastSteppedSide = leg.side;
					this.#lastPairBySide[leg.side === 1 ? 1 : 0] = leg.pairIndex;
					anyStepping = true;
					break;
				}
			}
		}

		const hadFootprints = this.#footprints.length > 0;
		if (hadFootprints) {
			this.#footprints = this.#footprints.filter(
				(print) => now - print.bornAt < FOOTPRINT_LIFETIME_MS
			);
		}
		const hasFootprints = this.#footprints.length > 0;

		if (
			anyStepping ||
			this.#dirty ||
			Math.abs(moveDelta) > 0.01 ||
			Math.abs(this.#targetAlong - this.#hubAlong) > 0.05 ||
			idleChanged ||
			hadFootprints ||
			hasFootprints
		) {
			this.#dirty = false;
			this.#commitVisuals();
		}

		if (
			anyStepping ||
			Math.abs(this.#targetAlong - this.#hubAlong) > 0.05 ||
			now - this.#lastMoveTime <= 140 ||
			!this.#reducedMotion
		) {
			this.#ensureFrame();
		}
	};

	#commitVisuals(): void {
		const alongReach = this.#alongReach();
		let swayCross = 0;
		let swayAlong = 0;

		for (const leg of this.#legStates) {
			if (leg.stepping) {
				const lift = Math.sin(leg.progress * Math.PI);
				swayCross -= this.#searchSide(leg.side) * lift * 0.22;
				swayAlong += leg.bendDir * lift * 0.14;
			}
		}

		const hubAlong = this.#hubAlong + swayAlong + this.#idleAlong;
		const kneeHubCross = swayCross + this.#idleCross;
		const sideShift = this.#sideView
			? SIDE_VIEW_LANE * 0.85 * this.#crossReach() * SIDE_VIEW_HUB_SHIFT
			: 0;
		const hubCross = kneeHubCross + sideShift;
		const hubXY = this.#toXY(hubAlong, hubCross);
		const nextLegs: SpiderLegPath[] = [];

		for (const leg of this.#legStates) {
			const lift = leg.stepping ? Math.sin(leg.progress * Math.PI) : 0;
			const footAlong = leg.footAlong;
			const footCross = leg.footCross - this.#searchSide(leg.side) * lift * 1.4;

			const dAlong = footAlong - hubAlong;
			const dCross = footCross - kneeHubCross;
			const dist = Math.hypot(dAlong, dCross);
			const uAlong = dist > 0.001 ? dAlong / dist : 0;
			const uCross = dist > 0.001 ? dCross / dist : leg.side;

			const usePositiveAlong = uCross * leg.bendDir >= 0;
			const pCross = usePositiveAlong ? -uAlong : uAlong;
			const pAlong = usePositiveAlong ? uCross : -uCross;

			const bow = Math.max(0.2, alongReach * 0.2 - dist * 0.1) + lift * 0.5;
			const kneeAlong = hubAlong + dAlong * 0.54 + pAlong * bow;
			const kneeCross = kneeHubCross + dCross * 0.54 + pCross * bow;

			const kneeXY = this.#toXY(kneeAlong, kneeCross);
			const footXY = this.#toXY(footAlong, footCross);

			nextLegs.push({
				index: leg.index,
				d: `M ${hubXY.x} ${hubXY.y} L ${kneeXY.x} ${kneeXY.y} L ${footXY.x} ${footXY.y}`
			});
		}

		this.legs = nextLegs;

		const now = performance.now();
		const printRadius = clamp(this.#trackThickness * 0.08, 1.2, 2.4);
		const nextFootprints: SpiderFootprint[] = [];

		for (const print of this.#footprints) {
			const age = now - print.bornAt;
			const alpha = footprintAlpha(age);
			if (alpha <= 0) continue;

			const xy = this.#toXY(print.along, print.cross);
			nextFootprints.push({ id: print.id, x: xy.x, y: xy.y, radius: printRadius, alpha });
		}

		this.footprints = nextFootprints;
	}
}
