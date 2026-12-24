import React, { useCallback, useEffect, useState } from 'react';
import { ComingSoonModal } from '@/components/ComingSoonModal';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { IntroVideo } from '@/components/IntroVideo';
import { ScrollExperience } from '@/components/ScrollExperience';
import { UpIsDownLoader } from '@/components/UpIsDownLoader';
import { getIntroVideoUrl, MEDIA_CONFIG } from '@/config/media';
import { framePreloader } from '@/engine/framePreloader';
import { useScrollLock } from '@/hooks/useScrollLock';
import { useThemeAudio } from '@/hooks/useThemeAudio';
import type { AppStage, ComingSoonTopic } from '@/types';
import { getDeviceProfile } from '@/utils/device';

export const App: React.FC = () => {
  const [stage, setStage] = useState<AppStage>('intro');
  const [exitingIntro, setExitingIntro] = useState(false);
  const [assetProgress, setAssetProgress] = useState(0);
  const [assetsReady, setAssetsReady] = useState(false);
  const [activeTopic, setActiveTopic] = useState<ComingSoonTopic | null>(null);

  const themeAudio = useThemeAudio(MEDIA_CONFIG.themeAudioVolume);
  useScrollLock(stage !== 'explore' || activeTopic !== null);

  useEffect(() => {
    let cancelled = false;
    const { isConstrained } = getDeviceProfile();
    let videoReady = isConstrained;
    let keyframesReady = false;
    let loadedFrames = 0;
    let totalFrames = isConstrained ? 16 : MEDIA_CONFIG.totalScrollFrames;

    const recomputeProgress = () => {
      if (cancelled) return;
      const framePct = (loadedFrames / Math.max(1, totalFrames)) * 65;
      const videoPct = videoReady ? 35 : 10;
      const total = Math.min(100, Math.round(framePct + videoPct));
      setAssetProgress((prev) => (total > prev ? total : prev));

      if (videoReady && keyframesReady) {
        setAssetsReady(true);
      }
    };

    const unsubscribe = framePreloader.subscribe((stats) => {
      loadedFrames = stats.loadedCount;
      totalFrames = stats.totalCount;
      if (stats.keyframesReady) keyframesReady = true;
      recomputeProgress();
    });

    void framePreloader.preloadKeyframes().then(() => {
      keyframesReady = true;
      recomputeProgress();
      if (!isConstrained) {
        void framePreloader.preloadAll();
      }
    });

    let probeVideo: HTMLVideoElement | null = null;
    const markVideoReady = () => {
      videoReady = true;
      recomputeProgress();
    };

    if (!isConstrained) {
      probeVideo = document.createElement('video');
      probeVideo.preload = 'auto';
      probeVideo.src = getIntroVideoUrl();
      probeVideo.addEventListener('canplaythrough', markVideoReady, { once: true });
      probeVideo.addEventListener('loadeddata', markVideoReady, { once: true });
      probeVideo.addEventListener('error', markVideoReady, { once: true });
    }

    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) {
        setAssetProgress(100);
        setAssetsReady(true);
      }
    }, MEDIA_CONFIG.safetyPreloadTimeoutMs);

    return () => {
      cancelled = true;
      unsubscribe();
      window.clearTimeout(safetyTimer);
      if (probeVideo) {
        probeVideo.removeEventListener('canplaythrough', markVideoReady);
        probeVideo.removeEventListener('loadeddata', markVideoReady);
        probeVideo.removeEventListener('error', markVideoReady);
        probeVideo.src = '';
      }
    };
  }, []);

  const handleJoinCrew = useCallback(() => {
    if (!getDeviceProfile().isConstrained) {
      void framePreloader.preloadAll();
    }
    themeAudio.play(true);
    setExitingIntro(true);
    setStage('video');
    window.setTimeout(() => {
      setExitingIntro(false);
    }, 300);
  }, [themeAudio]);

  const handleVideoComplete = useCallback(() => {
    void framePreloader.preloadAll();
    setStage('explore');
  }, []);

  const handleReplayVideo = useCallback(() => {
    setActiveTopic(null);
    framePreloader.trimNonEssential();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    themeAudio.play(true);
    setStage('video');
  }, [themeAudio]);

  const handleCloseModal = useCallback(() => {
    setActiveTopic(null);
  }, []);

  return (
    <ErrorBoundary>
      <audio ref={themeAudio.audioRef} src={MEDIA_CONFIG.themeAudioUrl} loop preload="metadata" />

      {stage === 'intro' || exitingIntro ? (
        <UpIsDownLoader
          assetProgress={assetProgress}
          assetsReady={assetsReady}
          exiting={exitingIntro}
          onJoinCrew={handleJoinCrew}
        />
      ) : null}

      <IntroVideo
        active={stage === 'video'}
        musicMuted={themeAudio.muted}
        onToggleMusic={themeAudio.toggleMute}
        onComplete={handleVideoComplete}
      />

      {stage === 'explore' ? (
        <ScrollExperience
          interactive
          musicMuted={themeAudio.muted}
          onToggleMusic={themeAudio.toggleMute}
          onOpenComingSoon={setActiveTopic}
          onReplayVideo={handleReplayVideo}
        />
      ) : null}

      <ComingSoonModal topic={activeTopic} onClose={handleCloseModal} />
    </ErrorBoundary>
  );
};

export default App;
