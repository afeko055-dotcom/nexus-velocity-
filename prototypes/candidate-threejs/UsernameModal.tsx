import { FormEvent, useEffect, useState } from 'react';
import { AtSign, CheckCircle2, LogOut, X } from 'lucide-react';
import { claimUniqueUsername } from '../../src/firebase/service';

interface UsernameModalProps {
  open: boolean;
  currentUsername: string | null;
  ownerToken: string;
  requiredReason?: string;
  forceRequired?: boolean;
  onClaimed: (username: string) => void;
  onClose?: () => void;
  onSignOut?: () => void;
}

export function UsernameModal({
  open,
  currentUsername,
  ownerToken,
  requiredReason,
  forceRequired = false,
  onClaimed,
  onClose,
  onSignOut,
}: UsernameModalProps) {
  const [value, setValue] = useState(currentUsername ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValue(currentUsername ?? '');
      setError(null);
      setSuccess(null);
    }
  }, [open, currentUsername, ownerToken]);

  if (!open) return null;

  const canDismiss = Boolean(onClose) && (!forceRequired || Boolean(currentUsername));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await claimUniqueUsername(value, currentUsername, ownerToken);
      if (!res.ok) {
        setError(res.error);
      } else {
        setSuccess(`Username @${res.username} saved!`);
        onClaimed(res.username);
      }
    } catch {
      setError('Could not verify username availability. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="username-modal"
      data-ui-control="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow">
              <AtSign className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">
                {currentUsername ? 'Update Your Username' : 'Username'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {requiredReason ?? 'Pick a unique username to connect to your account and play.'}
              </p>
            </div>
          </div>
          {canDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label htmlFor="umsw-username-input" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Username
            </label>
            <input
              id="umsw-username-input"
              data-testid="username-input"
              type="text"
              autoFocus
              maxLength={20}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
                setSuccess(null);
              }}
              placeholder="e.g. Striker_07"
              className="w-full rounded-xl border-2 border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-bold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-slate-400">
              3–20 characters • letters, numbers, and underscores only.
            </p>
          </div>

          {error && (
            <div
              data-testid="username-error"
              className="rounded-lg border border-rose-500/60 bg-rose-950/70 px-3 py-2 text-xs font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-3 py-2 text-xs font-bold text-emerald-200">
              <CheckCircle2 className="h-4 w-4" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              data-testid="username-submit"
              disabled={busy || value.trim().length < 3}
              className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 shadow transition hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Checking name...' : currentUsername ? 'Save Username' : 'Save Username & Continue'}
            </button>
            {canDismiss && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {!canDismiss && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-[11px] font-bold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out / use a different account</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
