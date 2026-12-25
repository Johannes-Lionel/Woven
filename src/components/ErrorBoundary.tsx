import { Component, type ErrorInfo, type ReactNode } from 'react';
import { formatReadableFirestoreError } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: formatReadableFirestoreError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-[#F6F7FA] dark:bg-[#11141B] p-6">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#181C26] border border-[#E6EAF0] dark:border-[#262C39] p-8 text-center">
            <h1 className="font-display text-xl font-semibold text-[#1D2430] dark:text-[#ECEFF4]">
              Something went wrong
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#5C6677] dark:text-[#98A2B3]">
              {this.state.message || 'An unexpected error interrupted your workspace.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#466B60] dark:bg-[#8BB8A8] px-5 py-2.5 text-sm font-medium text-white dark:text-[#11211B] transition-opacity hover:opacity-90"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
