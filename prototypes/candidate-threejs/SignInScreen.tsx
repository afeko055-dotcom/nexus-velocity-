import { ArrowLeft, Lock } from 'lucide-react';

interface SignInScreenProps {
  open: boolean;
  busy: boolean;
  error: string | null;
  reason?: string;
  onSignInGoogle: () => void;
  onSignInApple: () => void;
  onClose: () => void;
}

export function SignInScreen({
  open,
  busy,
  error,
  reason,
  onSignInGoogle,
  onSignInApple,
  onClose,
}: SignInScreenProps) {
  if (!open) return null;

  return (
    <div
      data-testid="signin-screen"
      data-ui-control="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/15 text-sky-300">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-black tracking-tight text-white">Sign In</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {reason ??
              'Sign in with your Google or Apple account to play online multiplayer, create or join live rooms, and compete with real players.'}
          </p>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            data-testid="signin-google-btn"
            disabled={busy}
            onClick={onSignInGoogle}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow transition hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46c-.28 1.5-1.12 2.77-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.94-2.89l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A11.99 11.99 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.6H1.27A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.27 5.4l4-3.11z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.27 6.6l4 3.11c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{busy ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            data-testid="signin-apple-btn"
            disabled={busy}
            onClick={onSignInApple}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-500 bg-black px-4 py-2.5 text-sm font-bold text-white shadow transition hover:bg-slate-950 disabled:opacity-60 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
              <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.08zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
            </svg>
            <span>{busy ? 'Signing in...' : 'Continue with Apple'}</span>
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-md border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-[11px] leading-snug text-rose-200">
            {error}
          </div>
        )}

        <p className="mt-4 text-center text-[10px] text-slate-400">
          You can still play single-player matches offline without signing in.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Game
        </button>
      </div>
    </div>
  );
}
