import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { BiometricSensor } from './BiometricSensor';
import { deletePasskey, describePasskeyError, getPasskeyHint, listPasskeys, passkeySupported, registerPasskey, type SensorState } from '../lib/biometrics';

interface Item { id: string; friendly_name?: string | null; created_at: string }

export function PasskeyManager() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [state, setState] = useState<SensorState>('idle');
  const [note, setNote] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const supported = passkeySupported();
  const [sensor, setSensor] = useState<boolean | null>(null);
  useEffect(() => {
    if (!supported) return;
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(setSensor).catch(() => setSensor(false));
  }, [supported]);

  const refresh = async () => {
    try { setItems((await listPasskeys()) as Item[]); }
    catch (e) { setItems([]); setState('error'); setNote(describePasskeyError(e)); }
  };
  useEffect(() => { refresh(); }, []);

  const run = async (action: () => Promise<void>, done: string) => {
    setState('active'); setNote('Waiting for your device…');
    try { await action(); setState('success'); setNote(done); await refresh(); }
    catch (e) { setState('error'); setNote(describePasskeyError(e)); }
  };

  const here = items?.some((p) => p.id === getPasskeyHint());

  return (
    <section className="av-pearl rounded-3xl p-4 text-[#080D1A]">
      <div className="flex items-center gap-3">
        <BiometricSensor state={state} />
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold">Fingerprint login</h3>
          <p className="text-[11px] text-[#4A566D]">
            {!supported ? 'This browser does not support fingerprint login.' : items === null ? 'Checking…' : here ? 'Active on this device.' : items.length ? 'Registered, but not set up from this browser.' : 'Not set up yet. Register once.'}
          </p>
          {supported && !here && (
            <button type="button" disabled={state === 'active'} onClick={() => run(registerPasskey, 'Fingerprint login is ready.')} className="av-primary mt-2 px-4 py-2 rounded-xl text-xs font-bold">
              Scan and register
            </button>
          )}
        </div>
      </div>
      {sensor === false && <p className="text-[11px] mt-2 font-semibold text-rose-700">No screen lock or fingerprint is available to this browser. Add a fingerprint in your phone settings and open AVENZA in Chrome.</p>}
      <p role="status" className="text-[11px] mt-2 text-[#33405A]">{note}</p>
      {items?.map((p) => (
        <div key={p.id} className="flex items-center justify-between gap-2 border-t border-[#C8D1DF] py-2 text-xs">
          <span className="truncate">{p.friendly_name || 'Registered device'} · {new Date(p.created_at).toLocaleDateString('en-NG')}</span>
          {confirmId === p.id ? (
            <span className="flex gap-2">
              <button type="button" onClick={() => { setConfirmId(null); run(() => deletePasskey(p.id), 'Removed.'); }} className="px-2 py-1.5 rounded-lg bg-rose-600 text-white font-bold">Confirm</button>
              <button type="button" onClick={() => setConfirmId(null)} className="px-2 py-1.5">Keep</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmId(p.id)} className="flex items-center gap-1 py-1.5 text-rose-700 font-semibold"><Trash2 className="w-3.5 h-3.5" />Remove</button>
          )}
        </div>
      ))}
    </section>
  );
}
