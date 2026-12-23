import { useCallback, useEffect, useRef, useState } from 'react';
import { clamp01 } from '@/utils/math';

export interface ThemeAudioController {
  readonly audioRef: React.RefObject<HTMLAudioElement | null>;
  readonly muted: boolean;
  readonly play: (restart?: boolean) => void;
  readonly toggleMute: () => void;
}

export function useThemeAudio(volume: number): ThemeAudioController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [muted, setMuted] = useState(false);
  const safeVolume = clamp01(volume);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = safeVolume;
    audio.muted = muted;
  }, [muted, safeVolume]);

  const play = useCallback(
    (restart = false) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.volume = safeVolume;
      audio.muted = muted;
      if (restart) {
        audio.currentTime = 0;
      }
      void audio.play().catch(() => {
        // Ignore browser autoplay rejections when triggered outside a direct user gesture
      });
    },
    [muted, safeVolume],
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      const audio = audioRef.current;
      if (audio) {
        audio.volume = safeVolume;
        audio.muted = next;
        if (!next && audio.paused) {
          void audio.play().catch(() => {});
        }
      }
      return next;
    });
  }, [safeVolume]);

  return { audioRef, muted, play, toggleMute };
}
