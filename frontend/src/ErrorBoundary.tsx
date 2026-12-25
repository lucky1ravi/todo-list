import { Component, type ReactNode } from "react";

/** Shows plain words instead of an empty page when a screen breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) {
      return this.props.children;
    }
    return (
      <p role="alert" className="p-6 text-danger">
        Something went wrong on this page. Reload it to start again.
      </p>
    );
  }
}
