import React, { useEffect, useRef } from 'react';
import { Anchor, Compass, X } from 'lucide-react';
import { COMING_SOON_TOPICS } from '@/config/content';
import type { ComingSoonTopic } from '@/types';

interface ComingSoonModalProps {
  readonly topic: ComingSoonTopic | null;
  readonly onClose: () => void;
}

export const ComingSoonModal: React.FC<ComingSoonModalProps> = ({ topic, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!topic) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [topic, onClose]);

  if (!topic) return null;

  const details = COMING_SOON_TOPICS[topic];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="coming-soon-title"
      aria-describedby="coming-soon-lore"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <button
          ref={closeButtonRef}
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div className="modal-seal" aria-hidden="true">
          {topic === 'register' ? <Anchor size={28} /> : <Compass size={28} />}
        </div>

        <span className="modal-coming-badge">Coming Soon</span>
        <h2 id="coming-soon-title" className="modal-title">
          {details.headline}
        </h2>
        <p className="modal-subtitle">{details.subtitle}</p>
        <p id="coming-soon-lore" className="modal-lore">
          {details.lore}
        </p>
        <p className="modal-coords">CHARTED SECTOR · {details.coordinates}</p>

        <button type="button" className="modal-action-btn" onClick={onClose}>
          Return to Deck
        </button>
      </div>
    </div>
  );
};
