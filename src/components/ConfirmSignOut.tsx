import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, RefreshCw, Timer } from 'lucide-react';

function Sheet({ icon, title, children, onClose }: { icon: ReactNode; title: string; children: ReactNode; onClose?: () => void }) {
  useEffect(() => {
    if (!onClose) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-5" role="alertdialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="av-auth-card w-full max-w-sm space-y-4 px-6 py-7 text-center" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0b1a3a] text-[#21D4F3]">{icon}</div>
        <h2 className="text-lg font-extrabold text-[#0b1226]">{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

const SECONDARY = 'w-full rounded-2xl border border-[#c4cfe0] bg-white py-3.5 text-sm font-bold text-[#0b1226]';
const DANGER = 'w-full rounded-2xl py-3.5 text-sm font-extrabold text-white bg-gradient-to-b from-[#f0566a] to-[#c81e3a] shadow-[0_4px_0_#7f1226] active:translate-y-[2px] active:shadow-[0_2px_0_#7f1226] disabled:opacity-60';

/** Asks for permission before ending a session. */
export function ConfirmSignOut({ onCancel, onConfirm, busy = false, admin = false }: { onCancel: () => void; onConfirm: () => void; busy?: boolean; admin?: boolean }) {
  return (
    <Sheet icon={<LogOut className="h-6 w-6" />} title="Sign out of AVENZA?" onClose={busy ? undefined : onCancel}>
      <p className="text-sm text-[#4a5870]">{admin ? 'The session ends on this device and the dashboard locks. Coming back needs your password and authenticator code.' : 'Your session ends on this device. You will need your password or fingerprint to come back.'}</p>
      <div className="space-y-2">
        <button type="button" autoFocus onClick={onCancel} disabled={busy} className={SECONDARY}>Stay signed in</button>
        <button type="button" onClick={onConfirm} disabled={busy} className={DANGER}>{busy ? 'Signing out…' : 'Yes, sign out'}</button>
      </div>
    </Sheet>
  );
}

/** Shown in the last minute before the automatic sign-out. */
export function IdleWarning({ seconds, onStay, onSignOut }: { seconds: number; onStay: () => void; onSignOut: () => void }) {
  return (
    <Sheet icon={<Timer className="h-6 w-6" />} title="Still there?">
      <p className="text-sm text-[#4a5870]">You have been inactive. For your safety you will be signed out in <b className="text-[#0b1226]">{seconds}s</b>.</p>
      <div className="space-y-2">
        <button type="button" autoFocus onClick={onStay} className="av-auth-btn">Stay signed in</button>
        <button type="button" onClick={onSignOut} className={SECONDARY}>Sign out now</button>
      </div>
    </Sheet>
  );
}

/** Asks permission before the page reloads. */
export function ConfirmRefresh({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <Sheet icon={<RefreshCw className="h-6 w-6" />} title="Refresh the dashboard?" onClose={onCancel}>
      <p className="text-sm text-[#4a5870]">The page will reload and show the loader for a few seconds. Anything you have not saved will be lost.</p>
      <div className="space-y-2">
        <button type="button" autoFocus onClick={onCancel} className={SECONDARY}>Cancel</button>
        <button type="button" onClick={onConfirm} className="av-auth-btn">Yes, refresh</button>
      </div>
    </Sheet>
  );
}
