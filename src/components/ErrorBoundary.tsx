import { Component, ReactNode } from 'react';
import { LostContact } from '@/components/sonar/LostContact';
import { LitButton, RubberKey } from '@/components/sonar/ConsoleParts';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    
    // Optional: Send to error tracking service in production
    // if (import.meta.env.PROD) {
    //   sendErrorToService(error, errorInfo);
    // }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: undefined });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <LostContact code="SYSTEM FAULT" message="Something broke on our side. Your progress is saved.">
          <LitButton color="green" width={220} height={64} className="text-xl" onClick={this.handleReset}>TRY AGAIN</LitButton>
          <RubberKey className="h-16" onClick={() => { window.location.href = '/'; }}>SURFACE</RubberKey>
          {this.state.error && (
            <details className="w-full font-label text-xs text-sonar-dim">
              <summary className="cursor-pointer tracking-[0.12em]">ERROR DETAILS</summary>
              <pre className="mt-2 overflow-auto whitespace-pre-wrap">{this.state.error.message}</pre>
            </details>
          )}
        </LostContact>
      );
    }

    return this.props.children;
  }
}
