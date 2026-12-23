import { getScrollFrameUrl, MEDIA_CONFIG } from '@/config/media';
import { getDeviceProfile, type DeviceProfile } from '@/utils/device';

export const TOTAL_FRAMES = MEDIA_CONFIG.totalScrollFrames;

export type FrameSource = ImageBitmap | HTMLImageElement;

export interface PreloadStats {
  readonly loadedCount: number;
  readonly totalCount: number;
  readonly keyframesReady: boolean;
  readonly allReady: boolean;
}

type StatsListener = (stats: PreloadStats) => void;

function releaseFrameSource(src: FrameSource | undefined): void {
  if (src && typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) {
    try {
      src.close();
    } catch {
      // Ignore bitmaps already closed by the browser
    }
  }
}

/**
 * Memory-bounded progressive frame preloader with sliding-window LRU bitmap eviction.
 *
 * - Constrained / mobile devices: decodes bitmaps at 960x540 (~2 MB/frame), enforces
 *   a strict 26-bitmap LRU ceiling (~50 MB peak RAM) with immediate ImageBitmap.close(),
 *   and relies on immutable CDN HTTP caching instead of retaining raw Blobs in JS heap.
 * - Desktop devices: caches compressed Blobs (~130 MB) for zero-latency re-decoding
 *   and keeps up to 96 full 1920x1080 ImageBitmaps resident around the active scroll head.
 */
class FramePreloader {
  private profile: DeviceProfile = getDeviceProfile();
  private blobs: Array<Blob | null> = new Array<Blob | null>(TOTAL_FRAMES).fill(null);
  private decoded = new Map<number, FrameSource>();
  private anchorIndices = new Set<number>();
  private inFlight = new Set<number>();
  private fetchedCount = 0;
  private keyframesReady = false;
  private startedKeyframes = false;
  private startedFull = false;
  private currentFocus = 0;
  private listeners = new Set<StatsListener>();

  constructor() {
    this.rebuildAnchorSet();
  }

  private rebuildAnchorSet(): void {
    this.anchorIndices.clear();
    this.anchorIndices.add(0);
    this.anchorIndices.add(TOTAL_FRAMES - 1);
    for (let i = 0; i < TOTAL_FRAMES; i += this.profile.anchorStep) {
      this.anchorIndices.add(i);
    }
  }

  subscribe(listener: StatsListener): () => void {
    this.listeners.add(listener);
    listener(this.getStats());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getStats(): PreloadStats {
    return {
      loadedCount: this.profile.isConstrained ? this.decoded.size : this.fetchedCount,
      totalCount: this.profile.isConstrained ? this.anchorIndices.size : TOTAL_FRAMES,
      keyframesReady: this.keyframesReady,
      allReady: this.profile.isConstrained ? this.keyframesReady : this.fetchedCount >= TOTAL_FRAMES,
    };
  }

  private emit(): void {
    const stats = this.getStats();
    for (const listener of this.listeners) {
      listener(stats);
    }
  }

  private touchLRU(index: number, source: FrameSource): void {
    if (this.decoded.has(index)) {
      this.decoded.delete(index);
    }
    this.decoded.set(index, source);
    this.evictIfNeeded();
  }

  private evictIfNeeded(): void {
    const limit = this.profile.maxDecodedBitmaps;
    if (this.decoded.size <= limit) return;

    const candidates: Array<{ idx: number; dist: number }> = [];
    for (const idx of this.decoded.keys()) {
      if (this.anchorIndices.has(idx)) continue;
      const dist = Math.abs(idx - this.currentFocus);
      if (dist <= 3) continue;
      candidates.push({ idx, dist });
    }

    candidates.sort((a, b) => b.dist - a.dist);

    for (const { idx } of candidates) {
      if (this.decoded.size <= limit) break;
      const bmp = this.decoded.get(idx);
      this.decoded.delete(idx);
      releaseFrameSource(bmp);
    }
  }

  private async decodeBlob(blob: Blob): Promise<FrameSource> {
    if (typeof createImageBitmap === 'function') {
      if (this.profile.isConstrained) {
        try {
          return await createImageBitmap(blob, {
            resizeWidth: 960,
            resizeHeight: 540,
            resizeQuality: 'medium',
          });
        } catch {
          return await createImageBitmap(blob);
        }
      }
      return await createImageBitmap(blob);
    }

    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const objUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(objUrl);
        reject(err);
      };
      img.src = objUrl;
    });
  }

  private async ensureDecoded(index: number): Promise<void> {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, index));
    if (this.decoded.has(clamped) || this.inFlight.has(clamped)) return;
    this.inFlight.add(clamped);

    try {
      let blob = this.blobs[clamped] ?? null;
      if (!blob) {
        const response = await fetch(getScrollFrameUrl(clamped));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        blob = await response.blob();
        if (!this.profile.isConstrained) {
          this.blobs[clamped] = blob;
          this.fetchedCount += 1;
        }
      }

      const source = await this.decodeBlob(blob);
      this.touchLRU(clamped, source);
      this.emit();
    } catch {
      // Tolerate transient network/decode errors so scrubbing never halts
    } finally {
      this.inFlight.delete(clamped);
    }
  }

  private async fetchBlobOnly(index: number): Promise<void> {
    if (this.profile.isConstrained || this.blobs[index] || this.inFlight.has(index)) return;
    this.inFlight.add(index);
    try {
      const response = await fetch(getScrollFrameUrl(index));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.blobs[index] = await response.blob();
      this.fetchedCount += 1;
      this.emit();
    } catch {
      // Ignore transient network failures
    } finally {
      this.inFlight.delete(index);
    }
  }

  private async runQueue(
    indices: readonly number[],
    task: (idx: number) => Promise<void>,
    concurrency: number,
  ): Promise<void> {
    let cursor = 0;
    const worker = async () => {
      while (cursor < indices.length) {
        const nextIndex = indices[cursor++];
        if (nextIndex !== undefined) {
          await task(nextIndex);
        }
      }
    };
    const count = Math.min(concurrency, indices.length);
    await Promise.all(Array.from({ length: count }, () => worker()));
  }

  async preloadKeyframes(): Promise<void> {
    if (this.startedKeyframes) return;
    this.startedKeyframes = true;
    this.profile = getDeviceProfile();
    this.rebuildAnchorSet();

    const leading = this.profile.isConstrained ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5];
    const unique = Array.from(new Set([...leading, ...this.anchorIndices])).sort((a, b) => a - b);

    await this.runQueue(unique, (idx) => this.ensureDecoded(idx), this.profile.fetchConcurrency);
    this.keyframesReady = true;
    this.emit();
  }

  async preloadAll(): Promise<void> {
    if (this.startedFull) return;
    this.startedFull = true;

    if (!this.keyframesReady) {
      await this.preloadKeyframes();
    }

    if (this.profile.isConstrained) {
      const warmup = Array.from({ length: 12 }, (_, i) => i);
      await this.runQueue(warmup, (idx) => this.ensureDecoded(idx), 2);
      return;
    }

    const initialDecode = Array.from({ length: 40 }, (_, i) => i);
    await this.runQueue(initialDecode, (idx) => this.ensureDecoded(idx), 6);

    const remaining: number[] = [];
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      if (!this.blobs[i]) remaining.push(i);
    }
    await this.runQueue(remaining, (idx) => this.fetchBlobOnly(idx), 6);
    this.emit();
  }

  updateFocusFrame(centerIndex: number): void {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(centerIndex)));
    if (Math.abs(clamped - this.currentFocus) < 1 && this.decoded.has(clamped)) {
      return;
    }
    this.currentFocus = clamped;

    const { frameStride, windowBehind, windowAhead, fetchConcurrency } = this.profile;
    const minIdx = Math.max(0, clamped - windowBehind);
    const maxIdx = Math.min(TOTAL_FRAMES - 1, clamped + windowAhead);
    const maxSpan = Math.max(windowAhead, windowBehind);

    const needed: number[] = [];
    for (let offset = 0; offset <= maxSpan; offset++) {
      const fwd = clamped + offset;
      if (
        fwd <= maxIdx &&
        (fwd % frameStride === 0 || fwd === TOTAL_FRAMES - 1) &&
        !this.decoded.has(fwd) &&
        !this.inFlight.has(fwd)
      ) {
        needed.push(fwd);
      }
      if (offset > 0) {
        const bwd = clamped - offset;
        if (
          bwd >= minIdx &&
          (bwd % frameStride === 0 || bwd === 0) &&
          !this.decoded.has(bwd) &&
          !this.inFlight.has(bwd)
        ) {
          needed.push(bwd);
        }
      }
    }

    const availableSlots = Math.max(0, fetchConcurrency - this.inFlight.size);
    for (let i = 0; i < Math.min(availableSlots, needed.length); i++) {
      const target = needed[i];
      if (target !== undefined) {
        void this.ensureDecoded(target);
      }
    }
  }

  getClosestFrame(index: number): { readonly source: FrameSource; readonly actualIndex: number } | null {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, index));
    const exact = this.decoded.get(clamped);
    if (exact) {
      return { source: exact, actualIndex: clamped };
    }

    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const lo = clamped - offset;
      if (lo >= 0) {
        const src = this.decoded.get(lo);
        if (src) return { source: src, actualIndex: lo };
      }
      const hi = clamped + offset;
      if (hi < TOTAL_FRAMES) {
        const src = this.decoded.get(hi);
        if (src) return { source: src, actualIndex: hi };
      }
    }
    return null;
  }

  trimNonEssential(): void {
    for (const [idx, bmp] of Array.from(this.decoded.entries())) {
      if (!this.anchorIndices.has(idx) && idx > 4) {
        this.decoded.delete(idx);
        releaseFrameSource(bmp);
      }
    }
  }
}

export const framePreloader = new FramePreloader();
