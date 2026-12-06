import { useState } from 'react';
import { Fingerprint, X } from 'lucide-react';
import { explainPasskeyFailure, getPasskeyHint, passkeySupported, registerPasskey } from '../lib/biometrics';

const KEY = 'avenza_fp_dismissed';
const AGAIN_AFTER = 3 * 24 * 60 * 60 * 1000;
const recentlyDismissed = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < AGAIN_AFTER; } catch { return false; } };

/** One-time card that offers to turn on fingerprint sign-in on this device. */
export function FingerprintPrompt() {
  const [visible, setVisible] = useState(() => passkeySupported() && !getPasskeyHint() && !recentlyDismissed());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
  if (!visible) return null;

  const enable = async () => {
    setBusy(true); setNote('Waiting for your fingerprint…');
    try { await registerPasskey(); setDone(true); setNote('Fingerprint login is on. Next time it signs you in automatically.'); setTimeout(() => setVisible(false), 3500); }
    catch (e) { setNote(await explainPasskeyFailure(e)); }
    finally { setBusy(false); }
  };
  const later = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* optional */ } setVisible(false); };

  return (
    <section className="av-pearl relative rounded-3xl p-4 text-[#080D1A]" aria-label="Turn on fingerprint login">
      {!done && <button type="button" onClick={later} aria-label="Not now" className="absolute right-3 top-3 p-1 text-[#4A566D]"><X className="h-4 w-4" /></button>}
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0b1a3a] text-[#21D4F3]"><Fingerprint className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="text-sm font-extrabold">Sign in with your fingerprint</h3>
          <p className="text-[11px] text-[#33405A]">Register once on this device. After that, opening the app signs you in automatically.</p>
          {!done && <button type="button" disabled={busy} onClick={enable} className="av-primary rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-60">{busy ? 'Waiting…' : 'Turn on fingerprint'}</button>}
          {note && <p role="status" className="text-[11px] font-semibold text-[#123B80]">{note}</p>}
        </div>
      </div>
    </section>
  );
}
