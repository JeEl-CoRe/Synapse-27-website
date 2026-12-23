import React from 'react';
import { Compass, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { ComingSoonTopic } from '@/types';

interface NavbarProps {
  readonly visible: boolean;
  readonly musicMuted: boolean;
  readonly onScrollToTop: () => void;
  readonly onOpenComingSoon: (topic: ComingSoonTopic) => void;
  readonly onToggleMusic: () => void;
  readonly onReplayVideo: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  visible,
  musicMuted,
  onScrollToTop,
  onOpenComingSoon,
  onToggleMusic,
  onReplayVideo,
}) => (
  <header className={`pirate-nav ${visible ? 'pirate-nav--visible' : ''}`}>
    <button type="button" className="nav-brand" onClick={onScrollToTop}>
      <Compass size={20} strokeWidth={1.7} aria-hidden="true" />
      <span>Synapse’27</span>
    </button>

    <nav className="nav-links" aria-label="Primary Navigation">
      <button type="button" className="nav-btn" onClick={() => onOpenComingSoon('events')}>
        Events
      </button>
      <button type="button" className="nav-btn" onClick={() => onOpenComingSoon('about')}>
        About
      </button>
      <button type="button" className="nav-btn" onClick={() => onOpenComingSoon('sponsors')}>
        Sponsor View
      </button>
      <button
        type="button"
        className="nav-btn nav-btn--primary"
        onClick={() => onOpenComingSoon('register')}
      >
        Register
      </button>
      <button
        type="button"
        className="nav-icon-btn"
        onClick={onToggleMusic}
        title={musicMuted ? 'Unmute Theme Music' : 'Mute Theme Music'}
        aria-label={musicMuted ? 'Unmute Theme Music' : 'Mute Theme Music'}
      >
        {musicMuted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
      </button>
      <button
        type="button"
        className="nav-icon-btn"
        onClick={onReplayVideo}
        title="Replay Intro Voyage"
        aria-label="Replay Intro Voyage"
      >
        <RotateCcw size={15} aria-hidden="true" />
      </button>
    </nav>
  </header>
);
