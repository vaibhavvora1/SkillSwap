import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg px-6 text-center text-ink">
          <div className="max-w-md rounded-[20px] border border-border bg-surface p-8">
            <h1 className="font-display text-3xl text-ink">Something went wrong</h1>
            <p className="mt-2 text-sm text-ink-2">
              Please refresh the page to continue. If the problem persists, contact support.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-on-brand hover:bg-brand-hover"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
