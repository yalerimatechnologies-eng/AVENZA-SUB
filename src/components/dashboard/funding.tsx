import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, XCircle, ShieldCheck, TriangleAlert } from 'lucide-react';
import { startFunding, verifyPayment, type PaymentOutcome } from '../../lib/payments';
import { holdFor } from '../../lib/hold';
import { BusyOverlay } from '../AvenzaLoader';

const MIN = 100;
const MAX = 500000;
const CHIPS = [1000, 2000, 5000, 10000];
const card = 'av-card rounded-3xl p-4 space-y-3';
const primary = 'av-primary w-full rounded-2xl py-3.5 text-sm font-extrabold disabled:opacity-60';

/** Add money: starts a Paystack payment. The wallet is credited only after the server confirms it. */
export function FundPage() {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isInteger(value) || value < MIN || value > MAX) return setError(`Enter a whole amount from ₦${MIN.toLocaleString()} to ₦${MAX.toLocaleString()}.`);
    setError(''); setBusy(true);
    try { await startFunding(value); }
    catch (x) { setError((x as Error).message); setBusy(false); }
  };

  return (
    <form onSubmit={submit} className={card}>
      {busy && <BusyOverlay message="Opening secure payment" />}
      <label className="block text-xs font-semibold text-[#C8D1DF]" htmlFor="fund-amount">Amount (₦)</label>
      <input id="fund-amount" inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} placeholder="e.g. 5000" className="av-field w-full rounded-2xl px-4 py-3.5 text-lg font-bold text-white outline-none" />
      <div className="grid grid-cols-4 gap-2">{CHIPS.map((c) => <button key={c} type="button" onClick={() => setAmount(String(c))} className="av-card av-press rounded-xl py-2 text-xs font-bold">₦{c.toLocaleString()}</button>)}</div>
      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-2.5 text-xs text-rose-200">{error}</p>}
      <button disabled={busy} className={primary}>Pay with Paystack</button>
      <p className="flex gap-2 text-[11px] text-[#8996AB]"><ShieldCheck className="h-4 w-4 shrink-0 text-[#25DDF5]" />You pay on Paystack's secure page. AVENZA never sees your card details. Your wallet is credited once AVENZA has confirmed the payment with Paystack, which can take a short while.</p>
    </form>
  );
}

const VIEW: Record<string, { icon: typeof Clock; tone: string; title: string; text: string }> = {
  SUCCESS: { icon: CheckCircle2, tone: 'text-emerald-300', title: 'Payment confirmed', text: 'Your wallet has been credited.' },
  PENDING: { icon: Clock, tone: 'text-amber-300', title: 'Waiting for confirmation', text: 'Paystack has not confirmed this payment yet. Your bank or network may be slow. Do not pay again: check again in a minute.' },
  INITIALIZED: { icon: Clock, tone: 'text-amber-300', title: 'Payment not completed', text: 'No payment has been received for this attempt yet.' },
  FAILED: { icon: XCircle, tone: 'text-rose-300', title: 'Payment failed', text: 'The payment did not go through and your wallet was not changed. If your bank shows a debit, contact support with the reference below.' },
  ABANDONED: { icon: XCircle, tone: 'text-rose-300', title: 'Payment cancelled', text: 'The payment was not completed and your wallet was not changed.' },
  REVERSED: { icon: TriangleAlert, tone: 'text-amber-300', title: 'Payment reversed', text: 'This payment was reversed. Contact support with the reference below.' },
  MISMATCH: { icon: TriangleAlert, tone: 'text-amber-300', title: 'Needs review', text: 'We received a payment that does not match the amount requested. Your wallet was not credited yet. Support will review it. Keep the reference below.' },
};

/** Shown after Paystack sends the customer back. The server decides the outcome. */
export function PaymentResult({ reference, onFinished, onClose }: { reference: string; onFinished: () => void; onClose: (again: boolean) => void }) {
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(true);
  const started = useRef(false);

  const check = async () => {
    setChecking(true); setError('');
    try {
      const r = await holdFor(() => verifyPayment(reference));
      setOutcome(r);
      if (r.status === 'SUCCESS') onFinished();
    } catch (x) { setError((x as Error).message); }
    finally { setChecking(false); }
  };
  useEffect(() => { if (started.current) return; started.current = true; void check(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const v = outcome ? VIEW[outcome.status] ?? VIEW.PENDING : null;
  const Icon = v?.icon ?? Clock;
  return (
    <div className={`${card} text-center`}>
      {checking && <BusyOverlay message="Confirming your payment with Paystack" />}
      {error ? (
        <>
          <XCircle className="mx-auto h-12 w-12 text-rose-300" />
          <h2 className="text-lg font-extrabold">Could not confirm yet</h2>
          <p className="text-xs text-[#C8D1DF]">{error}</p>
          <button type="button" onClick={check} className={primary}>Check again</button>
        </>
      ) : v && (
        <>
          <Icon className={`mx-auto h-12 w-12 ${v.tone}`} />
          <h2 className="text-lg font-extrabold">{v.title}</h2>
          <p className="text-xs text-[#C8D1DF]">{v.text}</p>
          {(outcome?.status === 'PENDING' || outcome?.status === 'INITIALIZED') && <button type="button" onClick={check} className={primary}>Check again</button>}
        </>
      )}
      <p className="break-all rounded-xl bg-[#080D1A] p-2 text-[11px] text-[#8996AB]">Reference: {reference}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onClose(false)} className="av-card av-press rounded-2xl py-3 text-xs font-bold">Back to wallet</button>
        <button type="button" onClick={() => onClose(true)} className="av-card av-press rounded-2xl py-3 text-xs font-bold">Add money</button>
      </div>
    </div>
  );
}
