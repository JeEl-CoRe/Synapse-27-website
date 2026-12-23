import React from 'react';
import { Anchor, Compass, Flame } from 'lucide-react';
import { STORY_BEATS } from '@/config/content';
import type { StoryBeatSpec } from '@/types';
import { computeChapterVisibility } from '@/utils/math';

interface StoryBeatsProps {
  readonly progress: number;
}

function renderChapterIcon(icon: StoryBeatSpec['icon']): React.ReactNode {
  switch (icon) {
    case 'compass':
      return <Compass size={13} aria-hidden="true" />;
    case 'anchor':
      return <Anchor size={13} aria-hidden="true" />;
    case 'flame':
      return <Flame size={13} aria-hidden="true" />;
  }
}

export const StoryBeats: React.FC<StoryBeatsProps> = ({ progress }) => (
  <>
    {STORY_BEATS.map((beat) => {
      const { opacity, translateY } = computeChapterVisibility(progress, beat.range);
      const isVisible = opacity > 0.01;

      return (
        <article
          key={beat.id}
          className={`story-beat-fixed story-beat--${beat.align}`}
          style={{
            opacity,
            transform: `translate3d(0, calc(-50% + ${translateY}px), 0)`,
            visibility: isVisible ? 'visible' : 'hidden',
          }}
          aria-hidden={!isVisible}
        >
          <span className="story-beat-chapter">
            {renderChapterIcon(beat.icon)} {beat.chapter}
          </span>
          <h2 className="story-beat-heading">{beat.heading}</h2>
          <p className="story-beat-body">{beat.body}</p>

          {beat.stats ? (
            <div className="story-beat-stats">
              {beat.stats.map((stat) => (
                <div key={stat.label}>
                  <div className="beat-stat-val">{stat.value}</div>
                  <div className="beat-stat-lbl">{stat.label}</div>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      );
    })}
  </>
);
