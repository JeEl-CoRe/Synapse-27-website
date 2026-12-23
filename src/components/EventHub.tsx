import React from 'react';
import {
  Anchor,
  Calendar,
  Crown,
  Flame,
  Info,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { EVENT_HIGHLIGHTS, PORTAL_ACTIONS } from '@/config/content';
import type { ComingSoonTopic, EventHighlight, PortalAction } from '@/types';

interface EventHubProps {
  readonly onOpenComingSoon: (topic: ComingSoonTopic) => void;
  readonly onReplayVideo: () => void;
}

function renderHighlightIcon(icon: EventHighlight['icon']): React.ReactNode {
  switch (icon) {
    case 'calendar':
      return <Calendar size={20} aria-hidden="true" />;
    case 'flame':
      return <Flame size={20} aria-hidden="true" />;
    case 'crown':
      return <Crown size={20} aria-hidden="true" />;
    case 'trophy':
      return <Trophy size={20} aria-hidden="true" />;
  }
}

function renderPortalIcon(icon: PortalAction['icon']): React.ReactNode {
  switch (icon) {
    case 'anchor':
      return <Anchor size={24} className="deck-btn-icon" aria-hidden="true" />;
    case 'scroll':
      return <ScrollText size={24} className="deck-btn-icon" aria-hidden="true" />;
    case 'info':
      return <Info size={24} className="deck-btn-icon" aria-hidden="true" />;
    case 'users':
      return <Users size={24} className="deck-btn-icon" aria-hidden="true" />;
  }
}

export const EventHub: React.FC<EventHubProps> = ({ onOpenComingSoon, onReplayVideo }) => (
  <section id="festival-deck" className="event-hub" aria-label="Synapse 27 Event Information">
    <div className="event-hub-inner">
      <div className="hub-header">
        <div className="hub-badge">
          <Sparkles size={13} aria-hidden="true" />
          <span>Synapse’27 · Official Festival Port</span>
        </div>
        <h2 className="hub-title">The Captain’s Command Deck</h2>
        <p className="hub-lead">
          Three days of fearless technology, live music, artistry, and high-seas rivalry. Chart your
          course through Synapse’27 and claim your place among the crew.
        </p>
      </div>

      <div className="hub-info-grid">
        {EVENT_HIGHLIGHTS.map((item) => (
          <div key={item.id} className="hub-info-card">
            <div className="hub-info-icon">{renderHighlightIcon(item.icon)}</div>
            <h3 className="hub-info-title">{item.title}</h3>
            <p className="hub-info-desc">{item.description}</p>
          </div>
        ))}
      </div>

      <div className="command-deck">
        <p className="command-deck-label">Choose Your Course · Synapse’27 Portals</p>
        <div className="command-btn-grid">
          {PORTAL_ACTIONS.map((action) => (
            <button
              key={action.topic}
              type="button"
              id={action.domId}
              className={`deck-btn ${action.featured ? 'deck-btn--featured' : ''}`}
              onClick={() => onOpenComingSoon(action.topic)}
            >
              {renderPortalIcon(action.icon)}
              <span className="deck-btn-title">{action.title}</span>
              <span className="deck-btn-sub">{action.subtitle}</span>
            </button>
          ))}
        </div>
      </div>

      <footer className="hub-footer">
        <span>© 2027 Synapse’27 · Charting Uncharted Waters</span>
        <button type="button" className="replay-btn" onClick={onReplayVideo}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>Replay Intro Voyage</span>
        </button>
      </footer>
    </div>
  </section>
);
