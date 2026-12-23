export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export interface ChapterVisibility {
  readonly opacity: number;
  readonly translateY: number;
}

/**
 * Computes fade-in, plateau, and fade-out opacity + gentle vertical parallax
 * for a scroll-choreographed story beat.
 */
export function computeChapterVisibility(
  progress: number,
  range: readonly [number, number, number, number],
): ChapterVisibility {
  const [start, peakStart, peakEnd, end] = range;
  if (progress <= start || progress >= end) {
    return { opacity: 0, translateY: progress <= start ? 34 : -28 };
  }
  if (progress < peakStart) {
    const t = smoothstep(start, peakStart, progress);
    return { opacity: t, translateY: (1 - t) * 34 };
  }
  if (progress > peakEnd) {
    const t = smoothstep(peakEnd, end, progress);
    return { opacity: 1 - t, translateY: -t * 28 };
  }
  return { opacity: 1, translateY: 0 };
}
