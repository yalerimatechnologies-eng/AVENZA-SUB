import { supabase } from './supabase';
import { allowLeave } from './refresh';

/** Turns a failed Edge Function call into a readable sentence. */
async function reason(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx && typeof ctx.json === 'function') {
    const body = await ctx.json().catch(() => null) as { error?: string } | null;
    if (body?.error) return body.error;
  }
  return 'Could not reach the payment service. Check your connection and try again.';
}

/** Starts a Paystack payment on the server and sends the customer to Paystack's secure page. */
export async function startFunding(amountNaira: number): Promise<void> {
  const { data, error } = await supabase.functions.invoke('paystack-init', { body: { amount: amountNaira } });
  if (error) throw new Error(await reason(error));
  const url = (data as { authorization_url?: string } | null)?.authorization_url;
  if (!url || !/^https:\/\/checkout\.paystack\.com\//.test(url)) throw new Error('The payment service returned an unexpected answer. Nothing was charged.');
  allowLeave();
  window.location.assign(url);
}

export type PaymentOutcome = { status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'ABANDONED' | 'REVERSED' | 'MISMATCH' | 'INITIALIZED'; credited?: boolean; note?: string };

/** Asks the server to confirm a payment with Paystack. The browser redirect is never treated as proof. */
export async function verifyPayment(reference: string): Promise<PaymentOutcome> {
  const { data, error } = await supabase.functions.invoke('paystack-verify', { body: { reference } });
  if (error) throw new Error(await reason(error));
  return data as PaymentOutcome;
}
