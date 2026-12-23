import React from 'react';
import { Compass, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  readonly children: React.ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Synapse27 ErrorBoundary caught:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="error-fallback" role="alert">
        <div className="error-fallback-card">
          <Compass size={34} className="deck-btn-icon" aria-hidden="true" />
          <h1 className="modal-title">Rough Waters Ahead</h1>
          <p className="modal-lore">
            The ship hit an unexpected squall while rendering this scene. Reload the deck to resume
            your voyage into Synapse’27.
          </p>
          <button type="button" className="modal-action-btn" onClick={this.handleReload}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reload Voyage</span>
          </button>
        </div>
      </main>
    );
  }
}
