import { createPortal } from 'react-dom';
import { UserRound, ShieldCheck, Timer, Fingerprint, LogOut, X } from 'lucide-react';

/** Slide-up profile card for the Super Administrator. */
export function ProfileSheet({ email, onClose, onSecurity, onSignOut }: { email: string; onClose: () => void; onSecurity: () => void; onSignOut: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/60" onClick={onClose} role="dialog" aria-modal="true" aria-label="Administrator profile">
      <div className="av-auth-card w-full max-w-md space-y-4 !rounded-b-none px-6 pb-8 pt-5" onClick={(e) => e.stopPropagation()} style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}>
        <div className="flex justify-end"><button type="button" onClick={onClose} aria-label="Close" className="p-1 text-[#4a5870]"><X className="h-5 w-5" /></button></div>
        <div className="-mt-4 flex flex-col items-center text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-b from-[#123B80] to-[#070B18] text-[#21D4F3] shadow-[0_5px_0_#050912]"><UserRound className="h-10 w-10" /></span>
          <h2 className="mt-3 text-xl font-extrabold text-[#0b1226]">Super Administrator</h2>
          <p className="break-all text-sm text-[#4a5870]">{email || 'Signed in'}</p>
        </div>
        <ul className="space-y-2 text-xs text-[#0b1226]">
          <li className="flex items-center gap-2 rounded-xl bg-white p-3"><ShieldCheck className="h-4 w-4 text-emerald-600" />Two-factor verified for this session</li>
          <li className="flex items-center gap-2 rounded-xl bg-white p-3"><Timer className="h-4 w-4 text-[#1648D8]" />Signs out automatically after 30 minutes of inactivity</li>
        </ul>
        <button type="button" onClick={onSecurity} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#c4cfe0] bg-white py-3.5 text-sm font-bold text-[#0b1226]"><Fingerprint className="h-4 w-4" />Security and fingerprint</button>
        <button type="button" onClick={onSignOut} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#f0566a] to-[#c81e3a] py-3.5 text-sm font-extrabold text-white shadow-[0_4px_0_#7f1226]"><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </div>,
    document.body,
  );
}
