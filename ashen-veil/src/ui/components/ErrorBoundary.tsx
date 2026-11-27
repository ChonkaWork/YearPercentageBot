import { Component, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Last line of defence: shows a recoverable error screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[ashen-veil] UI error', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fatal">
        <h1>The Veil flickers</h1>
        <p>Something went wrong while drawing this scene. Your progress is saved after every action.</p>
        <pre>{this.state.error.message}</pre>
        <button className="btn btn--primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
