import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getIntroVideoUrl } from '@/config/media';

interface IntroVideoProps {
  readonly active: boolean;
  readonly musicMuted: boolean;
  readonly onToggleMusic: () => void;
  readonly onComplete: () => void;
}

export const IntroVideo: React.FC<IntroVideoProps> = ({
  active,
  musicMuted,
  onToggleMusic,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const [fading, setFading] = useState(false);

  const finishVideo = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFading(true);
    window.setTimeout(onComplete, 320);
  }, [onComplete]);

  useEffect(() => {
    if (!active) return;
    completedRef.current = false;
    setFading(false);

    const video = videoRef.current;
    let retryTimer: number | undefined;

    if (video) {
      video.currentTime = 0;
      video.muted = true;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('webkit-playsinline', 'true');

      void video.play().catch(() => {
        retryTimer = window.setTimeout(() => {
          void video.play().catch(finishVideo);
        }, 150);
      });
    }

    return () => {
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    };
  }, [active, finishVideo]);

  if (!active) return null;

  return (
    <div className={`video-stage ${fading ? 'video-stage--fading' : ''}`}>
      <div className="video-portrait-ambient" aria-hidden="true" />
      <p className="video-portrait-caption video-portrait-caption--top" aria-hidden="true">
        Synapse’27 · The Voyage Begins
      </p>

      <div className="video-frame-shell">
        <video
          ref={videoRef}
          className="intro-video-el"
          src={getIntroVideoUrl()}
          muted
          playsInline
          preload="auto"
          onEnded={finishVideo}
          onError={finishVideo}
        />
      </div>

      <p className="video-portrait-caption video-portrait-caption--bottom" aria-hidden="true">
        Rotate for widescreen · Full voyage in view
      </p>

      <div className="video-hud">
        <button
          type="button"
          className="video-hud-btn"
          onClick={onToggleMusic}
          aria-label={musicMuted ? 'Unmute theme music' : 'Mute theme music'}
        >
          {musicMuted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
          <span>{musicMuted ? 'Unmute' : 'Sound'}</span>
        </button>
      </div>
    </div>
  );
};
