import { Component, ErrorInfo, ReactNode } from 'react';
import { ThreeCandidatePrototype } from '../prototypes/candidate-threejs/ThreeCandidatePrototype';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class GameErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected runtime error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Game runtime error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
          <div className="max-w-sm space-y-2 rounded-lg border border-amber-500/40 bg-slate-900 p-5">
            <h1 className="text-sm font-bold text-amber-300">Arena Error Recovered</h1>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="rounded bg-emerald-400 px-4 py-1.5 text-xs font-bold text-slate-950"
            >
              Return to Match
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <GameErrorBoundary>
      <main className="h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 antialiased">
        <ThreeCandidatePrototype />
      </main>
    </GameErrorBoundary>
  );
}
