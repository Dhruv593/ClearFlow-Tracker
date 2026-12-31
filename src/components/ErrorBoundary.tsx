import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
      message:
        'An unexpected error occurred while displaying this page. Reload the app to continue safely.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Clearflow ErrorBoundary caught error:', error, info);
    }
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface p-gutter-lg">
          <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded bg-error-container text-on-error-container">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              Something went wrong
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant break-words max-w-full">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-gutter-md py-2.5 rounded bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload app</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
