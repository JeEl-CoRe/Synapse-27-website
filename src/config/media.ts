import { isConstrainedDevice } from '@/utils/device';

export const MEDIA_CONFIG = {
  totalScrollFrames: 288,
  framePathPrefix: '/frames/ezgif-frame-',
  frameQueryTag: 'hd=1080',
  introVideoDesktopUrl: '/media/intro-hd.mp4?v=coral-v1',
  introVideoMobileUrl: '/media/intro-mobile.mp4?v=coral-v1',
  themeAudioUrl: '/media/theme.mp3',
  themeAudioVolume: 0.5,
  upIsDownImageUrl: '/media/up-is-down-ship.jpg',
  upIsDownWaterlineY: 0.395,
  upIsDownHoldMs: 1000,
  upIsDownTurnMs: 4800,
  safetyPreloadTimeoutMs: 5200,
  scrollInertiaRate: 6.2,
  velocityDampingRate: 10.0,
  maxMotionTrailWeight: 0.26,
} as const;

export function getIntroVideoUrl(): string {
  return isConstrainedDevice()
    ? MEDIA_CONFIG.introVideoMobileUrl
    : MEDIA_CONFIG.introVideoDesktopUrl;
}

export function getScrollFrameUrl(index: number): string {
  const clamped = Math.max(0, Math.min(MEDIA_CONFIG.totalScrollFrames - 1, Math.round(index)));
  const padded = String(clamped + 1).padStart(3, '0');
  return `${MEDIA_CONFIG.framePathPrefix}${padded}.jpg?${MEDIA_CONFIG.frameQueryTag}`;
}
