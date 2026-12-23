import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MEDIA_CONFIG } from '@/config/media';
import { framePreloader, TOTAL_FRAMES } from '@/engine/framePreloader';
import { ScrollFrameRenderer } from '@/engine/scrollFrameRenderer';
import { EventHub } from '@/components/EventHub';
import { Navbar } from '@/components/Navbar';
import { StoryBeats } from '@/components/StoryBeats';
import type { ComingSoonTopic } from '@/types';
import { getDeviceProfile } from '@/utils/device';
import { clamp01 } from '@/utils/math';

interface ScrollExperienceProps {
  readonly interactive: boolean;
  readonly musicMuted: boolean;
  readonly onToggleMusic: () => void;
  readonly onOpenComingSoon: (topic: ComingSoonTopic) => void;
  readonly onReplayVideo: () => void;
}

function getChapterLabel(progress: number, finaleDim: number): string {
  if (finaleDim > 0.25) return 'IV · Festival Deck';
  if (progress < 0.34) return 'I · The Gathering Fleet';
  if (progress < 0.68) return 'II · Skull Harbor';
  return 'III · Port Synapse';
}

export const ScrollExperience: React.FC<ScrollExperienceProps> = ({
  interactive,
  musicMuted,
  onToggleMusic,
  onOpenComingSoon,
  onReplayVideo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runwayRef = useRef<HTMLDivElement | null>(null);

  const smoothProgressRef = useRef(0);
  const smoothFinaleRef = useRef(0);
  const targetProgressRef = useRef(0);
  const targetFinaleRef = useRef(0);

  const [uiProgress, setUiProgress] = useState(0);
  const [uiFinale, setUiFinale] = useState(0);
  const [loadedFrames, setLoadedFrames] = useState(() => framePreloader.getStats().loadedCount);
  const [totalTrackedFrames, setTotalTrackedFrames] = useState(
    () => framePreloader.getStats().totalCount,
  );

  useEffect(() => {
    return framePreloader.subscribe((stats) => {
      setLoadedFrames(stats.loadedCount);
      setTotalTrackedFrames(stats.totalCount);
    });
  }, []);

  useEffect(() => {
    if (!interactive) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    targetProgressRef.current = 0;
    smoothProgressRef.current = 0;
    targetFinaleRef.current = 0;
    smoothFinaleRef.current = 0;
    setUiProgress(0);
    setUiFinale(0);
  }, [interactive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const deviceProfile = getDeviceProfile();
    const renderer = new ScrollFrameRenderer(canvas, deviceProfile.maxDpr);

    const handleResize = () => {
      renderer.resize(window.innerWidth, window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const updateScrollTargets = () => {
      const runwayEl = runwayRef.current;
      if (!runwayEl) return;

      const runwayScrollable = Math.max(1, runwayEl.offsetHeight - window.innerHeight);
      const scrollY = window.scrollY;
      targetProgressRef.current = clamp01(scrollY / runwayScrollable);

      const pastRunway = scrollY - runwayScrollable;
      targetFinaleRef.current = clamp01(pastRunway / (window.innerHeight * 0.55));
    };

    updateScrollTargets();
    window.addEventListener('scroll', updateScrollTargets, { passive: true });

    let rafId = 0;
    let lastTs = performance.now();
    let lastUiUpdate = 0;
    let smoothVelocity = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const prevProgress = smoothProgressRef.current;
      const damping = 1 - Math.exp(-MEDIA_CONFIG.scrollInertiaRate * dt);
      smoothProgressRef.current += (targetProgressRef.current - smoothProgressRef.current) * damping;
      smoothFinaleRef.current += (targetFinaleRef.current - smoothFinaleRef.current) * damping;

      if (Math.abs(targetProgressRef.current - smoothProgressRef.current) < 0.0001) {
        smoothProgressRef.current = targetProgressRef.current;
      }
      if (Math.abs(targetFinaleRef.current - smoothFinaleRef.current) < 0.0001) {
        smoothFinaleRef.current = targetFinaleRef.current;
      }

      const deltaFrames = (smoothProgressRef.current - prevProgress) * (TOTAL_FRAMES - 1);
      const instVelocity = deltaFrames / dt;
      const velDamp = 1 - Math.exp(-MEDIA_CONFIG.velocityDampingRate * dt);
      smoothVelocity += (instVelocity - smoothVelocity) * velDamp;
      if (Math.abs(smoothVelocity) < 0.05) smoothVelocity = 0;

      const progress = smoothProgressRef.current;
      const exactFrame = progress * (TOTAL_FRAMES - 1);
      framePreloader.updateFocusFrame(exactFrame);

      const stride = deviceProfile.frameStride;
      const indexA = Math.min(TOTAL_FRAMES - 1, Math.floor(exactFrame / stride) * stride);
      const indexB = Math.min(TOTAL_FRAMES - 1, indexA + stride);
      const frac = clamp01((exactFrame - indexA) / Math.max(1, indexB - indexA));
      const trailIndex =
        smoothVelocity >= 0
          ? Math.max(0, indexA - stride)
          : Math.min(TOTAL_FRAMES - 1, indexB + stride);

      const resolvedA = framePreloader.getClosestFrame(indexA);
      const resolvedB = framePreloader.getClosestFrame(indexB);
      const resolvedTrail = framePreloader.getClosestFrame(trailIndex);

      if (resolvedA) {
        const frameBSource = resolvedB ? resolvedB.source : resolvedA.source;
        const frameBIndex = resolvedB ? resolvedB.actualIndex : resolvedA.actualIndex;
        const frameTrailSource = resolvedTrail ? resolvedTrail.source : resolvedA.source;
        const frameTrailIndex = resolvedTrail ? resolvedTrail.actualIndex : resolvedA.actualIndex;

        const effectiveBlend =
          resolvedA.actualIndex === indexA && frameBIndex === indexB ? frac : 0;
        const speedNorm = clamp01((Math.abs(smoothVelocity) - 3.0) / 38.0);
        const trailWeight =
          frameTrailIndex !== resolvedA.actualIndex
            ? speedNorm * speedNorm * MEDIA_CONFIG.maxMotionTrailWeight
            : 0;

        renderer.render({
          frameA: resolvedA.source,
          indexA: resolvedA.actualIndex,
          frameB: frameBSource,
          indexB: frameBIndex,
          frameTrail: frameTrailSource,
          indexTrail: frameTrailIndex,
          blend: effectiveBlend,
          trailWeight,
          finaleDim: smoothFinaleRef.current,
        });
      }

      if (now - lastUiUpdate > 16) {
        lastUiUpdate = now;
        setUiProgress((prev) => (Math.abs(prev - progress) > 0.0004 ? progress : prev));
        setUiFinale((prev) =>
          Math.abs(prev - smoothFinaleRef.current) > 0.001 ? smoothFinaleRef.current : prev,
        );
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', updateScrollTargets);
      renderer.dispose();
    };
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleScrollHintClick = useCallback(() => {
    window.scrollTo({ top: window.innerHeight * 0.95, behavior: 'smooth' });
  }, []);

  const currentFrameNumber = Math.min(TOTAL_FRAMES, Math.round(uiProgress * (TOTAL_FRAMES - 1)) + 1);
  const showNavbar = interactive && uiProgress > 0.05;
  const showScrollPrompt = interactive && uiProgress < 0.025;

  return (
    <>
      <canvas ref={canvasRef} className="scroll-canvas-fixed" aria-hidden="true" />

      <Navbar
        visible={showNavbar}
        musicMuted={musicMuted}
        onScrollToTop={scrollToTop}
        onOpenComingSoon={onOpenComingSoon}
        onToggleMusic={onToggleMusic}
        onReplayVideo={onReplayVideo}
      />

      {interactive ? (
        <button
          type="button"
          className={`scroll-prompt ${showScrollPrompt ? '' : 'scroll-prompt--hidden'}`}
          aria-live="polite"
          onClick={handleScrollHintClick}
        >
          <span className="scroll-prompt-title">Scroll Down to Set Sail</span>
          <span className="scroll-prompt-sub">
            Scroll gently to sail frame-by-frame into Port Synapse
          </span>
          <div className="scroll-chevrons" aria-hidden="true">
            <ChevronDown size={20} className="scroll-chevron-1" />
            <ChevronDown size={20} className="scroll-chevron-2" />
          </div>
        </button>
      ) : null}

      {interactive ? (
        <aside
          className="voyage-rail"
          style={{ opacity: uiProgress > 0.015 && uiFinale < 0.85 ? 1 : 0 }}
          aria-hidden="true"
        >
          <div className="voyage-rail-meta">{getChapterLabel(uiProgress, uiFinale)}</div>
          <div className="voyage-rail-track">
            <div className="voyage-rail-fill" style={{ height: `${Math.round(uiProgress * 100)}%` }} />
          </div>
          <div className="voyage-rail-sub">
            Frame {String(currentFrameNumber).padStart(3, '0')} / {TOTAL_FRAMES}
          </div>
          {loadedFrames < totalTrackedFrames ? (
            <div className="voyage-rail-sub">
              Charting {Math.round((loadedFrames / Math.max(1, totalTrackedFrames)) * 100)}%
            </div>
          ) : null}
        </aside>
      ) : null}

      {interactive ? <StoryBeats progress={uiProgress} /> : null}

      <main className="scroll-content-layer">
        <div ref={runwayRef} className="voyage-runway" aria-hidden="true" />
        <EventHub onOpenComingSoon={onOpenComingSoon} onReplayVideo={onReplayVideo} />
      </main>
    </>
  );
};
