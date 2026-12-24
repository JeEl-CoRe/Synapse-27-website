export interface DeviceProfile {
  readonly isConstrained: boolean;
  readonly maxDpr: number;
  readonly frameStride: 1 | 2;
  readonly maxDecodedBitmaps: number;
  readonly windowBehind: number;
  readonly windowAhead: number;
  readonly fetchConcurrency: number;
  readonly anchorStep: number;
}

type NavigatorWithMemory = Navigator & { deviceMemory?: number };

export function isConstrainedDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const uaMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const narrowViewport = window.innerWidth <= 820;
  const memoryGb = (navigator as NavigatorWithMemory).deviceMemory;
  const lowMemory = typeof memoryGb === 'number' && memoryGb <= 4;
  return uaMobile || narrowViewport || lowMemory;
}

export function isPortraitMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth <= 900;
}

export function getDeviceProfile(): DeviceProfile {
  const constrained = isConstrainedDevice();
  if (constrained) {
    return {
      isConstrained: true,
      maxDpr: 1.5,
      frameStride: 2,
      maxDecodedBitmaps: 26,
      windowBehind: 8,
      windowAhead: 14,
      fetchConcurrency: 3,
      anchorStep: 20,
    };
  }
  return {
    isConstrained: false,
    maxDpr: 2,
    frameStride: 1,
    maxDecodedBitmaps: 96,
    windowBehind: 28,
    windowAhead: 48,
    fetchConcurrency: 6,
    anchorStep: 12,
  };
}
